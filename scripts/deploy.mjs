// Build the Bolna agent from agent/ and push it. Usage: node scripts/deploy.mjs [--dry-run]
// Creates the agent once (id saved in agent/agent-id.txt), then updates that same agent with a full PUT.
// Before each update the live agent is saved to backups/. After, the agent is fetched and checked.
import fs from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => fs.readFileSync(root + p, 'utf8');
const env = Object.fromEntries(read('.env').split('\n').filter((l) => /^\w+=/.test(l))
  .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
for (const k of ['BOLNA_API_KEY', 'MESA_API_KEY']) if (!env[k]) throw new Error(`${k} is empty in .env`);

const dry = process.argv.includes('--dry-run');
fs.mkdirSync(root + 'backups', { recursive: true });
const API = 'https://api.bolna.ai';
const idFile = root + 'agent/agent-id.txt';
let agentId = fs.existsSync(idFile) ? fs.readFileSync(idFile, 'utf8').trim() : '';

const prompt = read('agent/prompt.md');
const cfg = JSON.parse(read('agent/config.json'));
const tools = JSON.parse(read('agent/tools.json')).tools;
// --copy=bad-token | slow-alt: create a separate test agent with one broken tool; the live agent is untouched.
const copy = (process.argv.find((a) => a.startsWith('--copy=')) || '').slice(7);
if (copy === 'bad-token') tools.find((x) => x.name === 'get_booking').value.api_token = 'Bearer wrong-token-test';
// httpbin waits 10 s (its maximum) before replying; no Mesa key is sent to it.
if (copy === 'slow-alt') Object.assign(tools.find((x) => x.name === 'get_alternative_flights').value, { url: 'https://httpbin.org/delay/10', api_token: 'Bearer none' });
if (copy && !['bad-token', 'slow-alt'].includes(copy)) throw new Error(`unknown --copy=${copy}`);
if (copy) { agentId = ''; cfg.agent_name += ` · TEST COPY ${copy}`; }
const fill = (s) => s.replaceAll('${MESA_API_KEY}', env.MESA_API_KEY);
const apiTools = {
  tools: tools.map(({ value, ...fn }) => fn),
  tools_params: Object.fromEntries(tools.map((t) => [t.name, JSON.parse(fill(JSON.stringify(t.value)))])),
};

const body = {
  agent_config: {
    agent_name: cfg.agent_name,
    agent_welcome_message: cfg.agent_welcome_message,
    webhook_url: null,
    agent_type: 'other',
    tasks: [{
      task_type: 'conversation',
      tools_config: {
        llm_agent: cfg.llm_agent,
        synthesizer: cfg.synthesizer,
        transcriber: cfg.transcriber,
        input: { provider: 'plivo', format: 'wav' },
        output: { provider: 'plivo', format: 'wav' },
        api_tools: apiTools,
      },
      toolchain: { execution: 'parallel', pipelines: [['transcriber', 'llm', 'synthesizer']] },
      task_config: cfg.task_config,
    }],
  },
  agent_prompts: { task_1: { system_prompt: prompt } },
};

async function bolna(method, path, data) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${env.BOLNA_API_KEY}`, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${text.slice(0, 500)}`);
  try { return JSON.parse(text); } catch { return text; }
}

if (dry) {
  // Never print keys, even in a dry run.
  const safe = JSON.stringify(body, null, 2).replaceAll(env.MESA_API_KEY, '***');
  console.log(safe);
  process.exit(0);
}

if (agentId) {
  fs.mkdirSync(root + 'backups', { recursive: true });
  const current = await bolna('GET', `/v2/agent/${agentId}`);
  const file = `backups/agent-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  fs.writeFileSync(root + file, JSON.stringify(current, null, 2));
  console.log(`Backed up live agent to ${file}`);
  await bolna('PUT', `/v2/agent/${agentId}`, body);
  console.log(`Updated agent ${agentId}`);
} else {
  const res = await bolna('POST', '/v2/agent', body);
  agentId = res.agent_id;
  if (copy) {
    const c = await bolna('GET', `/v2/agent/${agentId}`);
    const p = (c.tasks?.[0] || c.agent_config?.tasks?.[0]).tools_config.api_tools.tools_params;
    const n = copy === 'bad-token' ? 'get_booking' : 'get_alternative_flights';
    console.log(`Created test copy ${agentId} (${c.agent_name}): ${n} url ${p[n].url}, token ${p[n].api_token.replaceAll(env.MESA_API_KEY, '***')}`);
    process.exit(0);
  }
  fs.writeFileSync(idFile, agentId + '\n');
  console.log(`Created agent ${agentId}`);
}

// Dispositions (extractions): update the ones that exist (scoped to this agent), create the rest.
const listed = await bolna('GET', `/dispositions/?agent_id=${agentId}`);
const existing = new Map((listed.agent_dispositions || []).map((d) => [d.name, d.id]));
for (const d of cfg.dispositions) {
  const body = { ...d, agent_id: agentId }; // model lives on the extraction category, not here
  if (existing.has(d.name)) await bolna('PUT', `/dispositions/${existing.get(d.name)}`, body);
  else await bolna('POST', '/dispositions/', body);
  console.log(`${existing.has(d.name) ? 'Updated' : 'Created'} extraction ${d.name}`);
}

// Read back and check what is live.
const live = await bolna('GET', `/v2/agent/${agentId}`);
const t = live.tasks?.[0] || live.agent_config?.tasks?.[0] || {};
const tc = t.tools_config || {};
const livePrompt = live.agent_prompts?.task_1?.system_prompt ?? '';
const after = await bolna('GET', `/dispositions/?agent_id=${agentId}`);
const liveDispObjs = after.agent_dispositions || [];
const liveDisp = liveDispObjs.map((d) => d.name);
const checks = {
  'prompt matches agent/prompt.md': livePrompt.trim() === prompt.trim(),
  'welcome message': (live.agent_welcome_message ?? live.agent_config?.agent_welcome_message) === cfg.agent_welcome_message,
  'tools': JSON.stringify((tc.api_tools?.tools || []).map((x) => x.name)) === JSON.stringify(tools.map((x) => x.name)),
  'tool descriptions match tools.json': tools.every((x) => (tc.api_tools?.tools || []).some((y) => y.name === x.name && y.description === x.description)),
  'tool URLs have no hyphen loss': Object.values(tc.api_tools?.tools_params || {}).every((p) => !p.url || p.url.startsWith('https://api-production-ace1b4c4.up.railway.app/v1/')),
  'tool keys filled in': !JSON.stringify(tc.api_tools || {}).includes('${'),
  'llm gpt-4.1-mini, temp 0.2, 300 tokens': tc.llm_agent?.llm_config?.model === 'gpt-4.1-mini' && tc.llm_agent?.llm_config?.temperature === 0.2 && tc.llm_agent?.llm_config?.max_tokens === 300,
  'llm fallback': (tc.llm_agent?.llm_config?.fallbacks || []).length === 1,
  'stt nova-3 en, 500 ms, A to Z keywords': tc.transcriber?.model === 'nova-3' && tc.transcriber?.language === 'en' && tc.transcriber?.endpointing === 500 && tc.transcriber?.keywords === cfg.transcriber.keywords,
  'stt fallback': (tc.transcriber?.fallbacks || []).length === 1,
  'tts voice': tc.synthesizer?.provider_config?.voice_id === cfg.synthesizer.provider_config.voice_id,
  'tts fallback': (tc.synthesizer?.fallbacks || []).length === 1,
  'task settings': Object.entries(cfg.task_config).every(([k, v]) => JSON.stringify(t.task_config?.[k]) === JSON.stringify(v)),
  'extractions': cfg.dispositions.length === liveDisp.length && cfg.dispositions.every((d) => liveDispObjs.some((x) => x.name === d.name && x.question === d.question)),
  'filler lines': tools.every((x) => (tc.api_tools?.tools || []).some((y) => y.name === x.name && JSON.stringify(y.pre_call_message) === JSON.stringify(x.pre_call_message))),
  'synth buffer 100': tc.synthesizer?.buffer_size === 100,
  'English only, no Hindi live': !tc.multilingual_config?.enabled && !JSON.stringify(t).includes('sarvam') && !JSON.stringify(t).includes('हिंदी'),
  'no real flight, seat, time, amount, PNR or refund id in prompt or tool text': ((txt) => !/6 ?E ?\d{3}|6 E \d \d \d|\b\d{1,2}[A-F]\b|\b\d \d [A-F]\b|\d{1,2}:\d\d|₹|\d,\d{3}|\b(?!2026\b)\d{4,}|R ?F ?-? ?\d|SB ?\d|S B \d|OPT-\d|(thousand|hundred)[a-z ]*rupees/.test(txt))(livePrompt + JSON.stringify((tc.api_tools?.tools || []).map(({ name, description, parameters, pre_call_message }) => ({ name, description, parameters, pre_call_message })))),
  'no transfer tool live': !JSON.stringify(tc.api_tools || {}).includes('transfer'),
};
for (const [k, ok] of Object.entries(checks)) console.log(`${ok ? 'OK  ' : 'FAIL'} ${k}`);
if (!checks['task settings']) for (const [k, v] of Object.entries(cfg.task_config)) if (JSON.stringify(t.task_config?.[k]) !== JSON.stringify(v)) console.log(`     task_config.${k}: want ${JSON.stringify(v)}, live ${JSON.stringify(t.task_config?.[k])}`);
fs.writeFileSync(root + 'backups/live-after-deploy.json', JSON.stringify(live, null, 2));
process.exitCode = Object.values(checks).every(Boolean) ? 0 : 1;
