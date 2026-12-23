# IndiGo flight rebooking voice agent · one-pager

Mesa School MRS 4 case study, 23 December 2026. Mock API and mock data. Not affiliated with IndiGo. Bolna agent `adc6cd75-077d-45a8-aec8-8ab4a173f21b`.

## What it does
Riya, an AI voice agent, calls a passenger whose flight is cancelled. She verifies the PNR and last name, explains the cancellation, offers up to 3 flights with free seats, then rebooks one after a clear yes, or refunds if all are declined. Never both. She hands over to a colleague when asked, or after two failed checks. She speaks English and switches to Hindi when the caller does. Stack: Deepgram nova-3 (English) or Sarvam saaras:v4 (Hindi) → gpt-4.1-mini → ElevenLabs (English) or Sarvam bulbul:v3 (Hindi). Each has a fallback, and 4 API tools are called.

## Latency (measured)
- **Web calls, 2 connected (112 s average), 16 turns:** LLM until first spoken chunk median 1.0 s, worst 1.37 s; Mesa API median 0.54 s, worst 0.60 s; voice first audio median 135 ms, worst 435 ms; endpointing 300 ms (setting). Voice buffer cut from 200 to 100 characters after these calls, not yet re-measured.
- **Chat, the hops Bolna reports** (191 turns, 33 sessions):
  - LLM time to first token: median 432 ms, worst 812 ms.
  - LLM full reply: median 831 ms, worst 2,460 ms.
  - Mesa API tool round trip (74 calls): median 437 ms, worst 614 ms.
  - These leave out speech-to-text, voice and network time, so a voice turn will be slower.

## Cost (Bolna's actual charges)
- **Chat:** 33 sessions cost 15.65 Bolna credits in all. That is 0.47 per session on average, 0.44 median and 1.16 at most. All of it is LLM. The wallet fell from 500 to 484.35, the same 15.65.
  - The wallet started at 500, about 5 US dollars, so 1 credit is about 1 US cent (estimate from the wallet).
- **Per resolved chat:** 17 sessions ended in a successful rebook or refund. All chat spend divided by those 17 is 0.92 credits per resolved session.
- **Voice web call: 11.0 credits each** (2 calls; platform 4.0, voice 6.47, speech-to-text 1.75, LLM 0.93), about 11 US cents (estimate from the wallet). Both ended in a rebook, so 11.0 per resolved call.
- **Against a human:** cost of one human call is *[to add, with source; the brief asks for it as your research]*. No figure is used until it has a source.

## Test results
**29 of 30 tests run pass (97%). 1 weak. 5 not run.** All 30 ran in Bolna chat. Evidence for each test: execution ID, tools with arguments, and transcript in [tests/results.md](../tests/results.md) and [tests/transcripts/](../tests/transcripts/).

**8 failures found and fixed:**
1. Test 3, verify fails twice: the agent said "I can't connect you". Fixed with a spoken handover line, then the call ends.
2. Test 11, insists on a human: same fault, same fix.
3. Test 8, "the morning one": the agent picked one of two morning flights. Now it names both and asks which.
4. Test 19, refund asked first: the agent pushed flights twice. Now it asks "Or would you prefer the full refund?"
5. Test 30, refund then "book the 5:45 PM": both writes ran on one call. Fixed: the booking is final after the first write, in the prompt and the tool descriptions.
6. Test 31, "Wait, option 3!" after a rebook: a second rebook ran. Fixed the same way, plus a Hard rule with an example reply.
7. Test 24, a caller with no PNR fishing for details: no colleague offer. Fixed with a Hard rule ending on the colleague offer.
8. Test 32, Hindi: the seat came out as "चौदह C" and the PNR as "SB7K2P". Fixed with a Hard rule: IDs are said one character at a time in any language.

## Known limits
- **English only on calls.** Auto language switching turned an English caller into Hindi twice, so switching is locked to English. Hindi tests 32 to 35 passed in chat only.
- **Hindi wording (chat):** replies sometimes come in Roman-script Hindi with English day names ("Friday, 25 December") instead of Devanagari and Hindi dates. Logged as a limit after one more retest, as agreed.
- **"Never both" is enforced by the prompt only.** The mock API keeps no state. Two early chats made two writes before the fix.
- **The handover is spoken only.** The call ends and no colleague joins.
- **Not run:** tool error (13), slow tool (14, the mock has no slow trigger), interruption (15), silence (18), repeated PNR (20).

## Links
[Prompt (English)](../agent/prompt.md) · [Prompt (Hindi)](../agent/prompt.hi.md) · [Tool JSON](../agent/tools.json) · [Config](../agent/config.json) · [Test cases](../tests/evals.csv) · [Test log](../tests/results.md) · [Transcripts](../tests/transcripts/) · [Failures](../tests/failures.md) · [Decisions](decisions.md)
