# IndiGo flight rebooking voice agent

A Bolna voice agent that calls a passenger whose flight is cancelled. It verifies the booking, explains the cancellation, offers up to 3 new flights, then rebooks one or, if all are declined, refunds. It never does both.

Mesa School case study, Voice AI final build, 23 December 2026. Mock API and mock data. Not affiliated with or endorsed by IndiGo.

- **Demo recording:** https://drive.google.com/file/d/1MOCoOA0voRcka0Lidopyi1jojXNuvH6l/view
- **Try it:** open this agent in the Bolna dashboard and use its web call or "Chat with agent". Use a test booking below.
- **Bolna agent ID:** `adc6cd75-077d-45a8-aec8-8ab4a173f21b`
- **Results:** 38 of 42 graded test runs pass (90%): chat 27 of 29, web call 11 of 13.
  - Reply latency on web calls: median 0.9 s, worst 1.7 s, after the caller's words are transcribed.
  - Cost: ₹12 per full call (measured), about ₹17 per resolved call (estimate).
  - Summary: [docs/one-pager.md](docs/one-pager.md). Full log: [tests/results.md](tests/results.md).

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
| [tests/evals.csv](tests/evals.csv) | 36 test cases with pass rules and status: the brief's 14 plus 22 more. 32 to 35 (Hindi) were removed |
| [tests/results.md](tests/results.md) | Pass or fail per run, with evidence |
| [tests/transcripts/](tests/transcripts/) | One file per test: every run's transcript and tool calls with arguments, from Bolna's executions API |
| [tests/transcripts/executions/](tests/transcripts/executions/) | One file per Bolna execution (chat and web call) |
| [tests/manual-test-log.md](tests/manual-test-log.md) | The tester's own log, matched to execution IDs |
| [docs/one-pager.md](docs/one-pager.md) | What it does, measured latency and cost, pass rate, known limits |
| [scripts/evidence.py](scripts/evidence.py) | Builds the transcript files from saved execution and log JSON |
| [tests/failures.md](tests/failures.md) | What broke and how it was fixed |
| [docs/architecture.md](docs/architecture.md) | Component map and call flow (Mermaid) |
| [docs/decisions.md](docs/decisions.md) | Choices and trade-offs |

## How it works

Caller on Bolna's web call or chat → Bolna agent: Deepgram STT → gpt-4.1-mini → ElevenLabs TTS, each with a fallback → tools call the Mesa airline API. For a person, the agent says it is passing the call to a colleague and ends the call. After the call Bolna extracts `call_outcome`, `pnr`, `new_flight`, `seat` and `refund_id`.

```mermaid
flowchart LR
  Caller["Caller on Bolna web call or chat"] -. audio or text .-> STT["STT: Deepgram nova-3<br/>fallback nova-2"]
  STT --> LLM["LLM: gpt-4.1-mini<br/>fallback gpt-4o-mini<br/>prompt: agent/prompt.md"]
  LLM --> TTS["TTS: ElevenLabs Nainsi<br/>fallback Polly Kajal"]
  TTS -. audio .-> Caller
  LLM -- function calls --> Tools["4 tools: agent/tools.json"] -- HTTPS + Bearer key --> Mesa["Mesa mock airline API"]
  LLM --> Ext["Extractions: call_outcome, pnr,<br/>new_flight, seat, refund_id"]
```

Call flow diagram: [docs/architecture.md](docs/architecture.md).

### The prompt

[agent/prompt.md](agent/prompt.md) opens with 8 Hard rules, then speaking style, call flow, rules, tool failures, handover and closing. Every example uses placeholders like `<flight>`, never real booking values. The Hard rules:

1. The booking is final after the first rebook or refund. The agent says "booked" only after the tool succeeded.
2. With no PNR and last name, it shares nothing and offers a colleague on the second try.
3. IDs are said one character at a time: "S B 7 K 2 P", "seat 1 4 C".
4. Handover: on any request for a person, two push-backs or an angry caller, it says the full handover line and ends.
5. It never gives the same reply twice in a row.
6. It explains the cancellation (flight, route, date, time, reason, apology, choices) before offering flights.
7. The reason comes only from `status_reason`.
8. If the flight is not cancelled, it offers nothing and closes.

The PNR is read back, with "B as in Bombay" for letters that sound alike, and looked up only after a yes.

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
| STT | Deepgram nova-3, `en`, endpointing 500 ms, keywords for PNRs, names, cities, the letters A to Z and words for a person (fallback Deepgram nova-2) |
| TTS | ElevenLabs "Nainsi - Conversational", Indian English, starts after 100 characters (fallback Polly Kajal, en-IN) |
| Interruption | 2 words |
| "Are you still there?" | after 8 s |
| Hang up on silence | 20 s |
| Max call length | 300 s |
| Hangup prompt | On: after the close, after the handover line, or when the caller asks to end |

## Setup

Needs Node 18+, a Bolna API key and the Mesa class key.

1. Clone this repo and create `.env` in the repo root (it is git-ignored):
   ```
   BOLNA_API_KEY=
   MESA_API_KEY=
   ```
2. Deploy the agent:
   ```bash
   node scripts/deploy.mjs
   ```
   The first run creates the agent and writes its ID to `agent/agent-id.txt`. Later runs update that same agent with a full PUT, after saving the live version to `backups/`. The script then fetches the agent and prints OK or FAIL for the prompt, tools, models, fallbacks, call settings and extractions, and confirms no transfer tool is live. Existing extractions are updated in place. `node scripts/deploy.mjs --dry-run` prints the payload with keys masked.

3. Optional checks:
   - `node scripts/deploy.mjs --copy=bad-token` or `--copy=slow-alt` creates a separate test agent with a broken or slow tool, for the tool-error and slow-tool tests. The live agent is not touched. Delete the copy afterwards.
   - `python3 scripts/evidence.py <folder>` builds the transcript files from execution and log JSON saved from Bolna's executions API (`GET /executions/{id}` and `/executions/{id}/log`).

Keys are never written to the repo. `tools.json` holds placeholders that the deploy script fills in at run time.

## Test log

Test cases are in [tests/evals.csv](tests/evals.csv). Results, with channel, execution ID and a reason for each, are in [tests/results.md](tests/results.md). A case is only marked pass with that evidence; a case not run stays "not run".

## Known limits

- The mock API keeps no state: rebooking and refunding the same PNR both succeed. The "never both" rule is enforced by the prompt only.
- The handover is spoken only: the call ends and no colleague actually joins. A real rollout would need a queue or callback behind it.
- The mock API has no slow or error trigger. Tests 13 (tool error) and 14 (slow tool, 10.7 s) were run on temporary copies of the agent, then deleted.
- English only. Hindi was built and passed in chat, but on voice calls it caused false language switches, so it was removed.
