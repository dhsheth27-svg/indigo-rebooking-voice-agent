# IndiGo flight rebooking voice agent

A Bolna voice agent that calls a passenger whose flight is cancelled. It verifies the booking, explains the cancellation, offers up to 3 new flights, then rebooks one or, if all are declined, refunds. It never does both.

Mesa School case study, Voice AI final build, 23 December 2026. Mock API and mock data. Not affiliated with or endorsed by IndiGo.

- **Try it:** https://indigo-rebooking-webcall.vercel.app (browser, microphone, no login)
- **Bolna agent ID:** `adc6cd75-077d-45a8-aec8-8ab4a173f21b`

## Test bookings (mock data)

| PNR | Last name | Case |
|---|---|---|
| SB7K2P | Sharma | Happy path. Option 1 → seat 14C, option 2 → 22A, option 3 → 8D |
| SB8M4Q | Gupta | Option 1 (6E 223) is full; only 6E 225 at 3:30 PM is offered |
| SB3D6W | Das | Decline both → full refund of ₹8,120, refund number RF-9698 |
| SB7K2P | Kumar | Wrong last name → 404, no data shared |

## What is in the repo

| Path | What it is |
|---|---|
| [agent/prompt.md](agent/prompt.md) | The voice prompt (system prompt) |
| [agent/tools.json](agent/tools.json) | The 4 API tools, with a `${MESA_API_KEY}` placeholder |
| [agent/config.json](agent/config.json) | Models, voice, call settings, fallbacks, extractions |
| [agent/agent-id.txt](agent/agent-id.txt) | The one Bolna agent this repo deploys to |
| [scripts/deploy.mjs](scripts/deploy.mjs) | Builds the agent from `agent/`, backs up the live one, pushes it, reads it back and checks it |
| [webcall/](webcall/) | Public web call page and the Vercel function that mints Bolna sessions |
| [tests/evals.csv](tests/evals.csv) | 20 test cases: the brief's 14 plus 6 more |
| [tests/results.md](tests/results.md) | Pass or fail per run, with evidence |
| [tests/failures.md](tests/failures.md) | What broke and how it was fixed |
| [docs/architecture.md](docs/architecture.md) | Component map and call flow (Mermaid) |
| [docs/decisions.md](docs/decisions.md) | Choices and trade-offs |

## How it works

Visitor's browser → Vercel function (mints a Bolna web call session; the Bolna key never reaches the browser) → Bolna agent: Deepgram STT → gpt-4.1-mini → ElevenLabs TTS, each with a fallback → tools call the Mesa airline API. For a person, the agent says it is passing the call to a colleague and ends the call. After the call Bolna extracts `call_outcome`, `pnr`, `new_flight`, `seat` and `refund_id`.

Diagrams: [docs/architecture.md](docs/architecture.md).

### Tools

| Tool | Call | When |
|---|---|---|
| `get_booking` | `GET /v1/airline/bookings?pnr&last_name` | First, once the caller gives PNR and last name |
| `get_alternative_flights` | `GET /v1/airline/alternatives?pnr` | After the booking shows cancelled |
| `rebook_flight` | `POST /v1/airline/rebook {pnr, option_id}` | Only after one option is read back and the caller says a clear yes |
| `refund_booking` | `POST /v1/airline/refund {pnr}` | Only after every option is declined and a clear yes to a refund |

Full JSON: [agent/tools.json](agent/tools.json).

**Handover to a person:** there is no Transfer Call tool and no phone number. When the caller asks for a person, verification fails twice, or the caller accepts a colleague after a failure, the agent says "I'm passing your call to a colleague now. Thank you for your patience." and the call ends. It is logged as `call_outcome` = `transferred`, or `verify_failed` after two failed checks.

### Key settings

| Setting | Value |
|---|---|
| LLM | OpenAI gpt-4.1-mini, temperature 0.2, max 300 tokens (fallback gpt-4o-mini) |
| STT | Deepgram nova-3, `en`, endpointing 300 ms, keywords for PNRs, names and cities (fallback Sarvam saaras:v3) |
| TTS | ElevenLabs "Nainsi - Conversational", Indian English (fallback Polly Kajal, en-IN) |
| Interruption | 2 words |
| "Are you still there?" | after 8 s |
| Hang up on silence | 20 s |
| Max call length | 300 s |
| Hangup prompt | On: after the close, after the handover line, or when the caller asks to end |

## Setup

Needs Node 18+, a Bolna API key and the Mesa class key.

1. Create `.env` in the repo root (it is git-ignored):
   ```
   BOLNA_API_KEY=
   MESA_API_KEY=
   ```
2. Deploy the agent:
   ```bash
   node scripts/deploy.mjs
   ```
   The first run creates the agent and writes its ID to `agent/agent-id.txt`. Later runs update that same agent with a full PUT, after saving the live version to `backups/`. The script then fetches the agent and prints OK or FAIL for the prompt, tools, models, fallbacks, call settings and extractions, and confirms no transfer tool is live. Existing extractions are updated in place. `node scripts/deploy.mjs --dry-run` prints the payload with keys masked.
3. Deploy the call page (from `webcall/`, with the Vercel CLI):
   ```bash
   vercel env add BOLNA_API_KEY production
   ```
   ```bash
   vercel env add BOLNA_AGENT_ID production
   ```
   ```bash
   vercel deploy --prod
   ```

Keys are never written to the repo. `tools.json` holds placeholders that the deploy script fills in at run time.

## Test log

Test cases are in [tests/evals.csv](tests/evals.csv). Results, with channel, execution ID and a reason for each, are in [tests/results.md](tests/results.md). A case is only marked pass with that evidence; a case not run stays "not run".

## Known limits

- The mock API keeps no state: rebooking and refunding the same PNR both succeed. The "never both" rule is enforced by the prompt only.
- The handover is spoken only: the call ends and no colleague actually joins. A real rollout would need a queue or callback behind it.
- The page's rate limit lives in memory and resets when Vercel starts a new instance.
- There is no slow-response trigger in the mock API, so the slow-tool case cannot be forced.
