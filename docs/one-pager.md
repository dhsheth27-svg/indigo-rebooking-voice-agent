# IndiGo flight rebooking voice agent · one-pager

Mesa School MRS 4 case study, 23 December 2026. Mock API and mock data. Not affiliated with IndiGo. Bolna agent `adc6cd75-077d-45a8-aec8-8ab4a173f21b`.

## What it does
Riya, an AI voice agent, calls a passenger whose flight is cancelled. She takes the PNR and last name, reads them back, and looks up the booking only after a yes. She explains the cancellation and offers up to 3 flights with free seats. She rebooks one after a clear yes, or refunds if every option is declined. Never both.
She hands over to a colleague when asked, after two failed checks, or when a caller pushes back. English only. Stack: Deepgram nova-3 → gpt-4.1-mini → ElevenLabs, with a fallback for each, plus 4 API tools.

## Latency (measured, Bolna web calls)
11 connected web calls, 57 caller turns, 28 tool turns. Source: Bolna execution logs. [Details](../tests/results.md).

| | Median | Worst |
|---|---|---|
| Caller's last word transcribed → agent audio starts | 0.90 s | 1.74 s |
| Tool sent → agent audio after the result | 1.58 s | 2.35 s |
| Hop: Mesa API | 0.54 s | 0.65 s |
| Hop: LLM until the first spoken chunk | 0.89 s | 1.52 s |
| Hop: voice, first audio | 0.13 s | 0.51 s |

- Add endpointing on top of the first row: 500 ms since 12:18, 300 ms before.
- The 7 calls on the 12:20 settings: caller turns median 0.90 s, worst 1.62 s; tool turns median 1.53 s, worst 1.77 s.
- Browser and network playback time is not in these numbers.

## Cost (Bolna's actual charges, plus labelled estimates)
- **Per full call: $0.14, about ₹12** at ₹85 per dollar. Measured: Bolna's charge on full calls the agent ended itself, about 2 min 10 s long.
  - The two such calls are 05f401f4 (131 s) and ffe5d491 (126 s), 13.75 credits each.
- **Resolution rate: 70%** (estimate, pilot target). **Cost per resolved call: about ₹17** (estimate), that is ₹12 ÷ 0.7.
- **Against a human:** one human call costs **₹45** (estimate, Mesa voice sprint cost model).
- **Saving: about ₹6.8 lakh a month at 35,000 calls (estimate).** 35,000 × (70% × ₹45 − ₹12).
- Note: test calls were often ended early by the tester once the case had passed. Their average length (107 s) and cost ($0.11) are not real call figures, and the share that ended in a rebook or refund is not a resolution rate.

## Test results
**Chat: 27 of 29 pass (1 weak, 1 fail). Web call: 11 of 13 pass (1 weak, 1 fail). Overall 38 of 42 graded runs (90%).** 1 not run. Hindi tests 32 to 35 removed. The fails: no PNR read-back in an early chat (fixed since), and a web call on the old Hindi settings. The test 29 handover failed once and passed on the retest after the fix.
- Every test has its execution ID, its tool calls with arguments, and its transcript: [test log](../tests/results.md), [transcripts](../tests/transcripts/).
- No booking or refund ever ran on a web call without a clear yes.

**Failures found and fixed:**
1. Failed verification (test 3) and "get me a person" (test 11): the agent said "I can't connect you". Fixed with the handover line.
2. "The morning one" when two flights are in the morning (test 8): it picked one. Now it names both.
3. Asked for a refund first (test 19): it pushed flights twice. Now it ends with "Or would you prefer the full refund?"
4. Refund then rebook (test 30), and a second rebook after a yes (test 31): both writes ran. Fixed: the booking is final after the first write.
5. No PNR, fishing for details (test 24): it never offered a colleague. Now it does on the second try.
6. Web: false switches to Hindi on English callers. Hindi removed.
7. Web: it refused "s b eight m four q" and sent a misheard PNR. Fixed with a read-back before the lookup, spoken words turned into a PNR, and A to Z as keywords.
8. Web: it claimed a booking with no tool call, copying an example seat. Examples now use placeholders, and it may claim a booking only after the tool succeeds.
9. Web: it said "Goodbye" instead of the handover line. Now a Hard rule.

## Known limits
- **Phonetic read-back:** in the test 29 retest it repeated a letter ("S B as in Bombay, B, 3…"). The caller said yes and the right PNR was used, but a caller could be confused.
- **Mishearing B and P:** speech-to-text heard "S B" as "S P" once, and the caller said yes to the read-back. The 404 caught it. The read-back now says "B as in Bombay"; not yet re-tested.
- **"Never both" is enforced by the prompt only.** The mock API keeps no state.
- **The handover is spoken only.** No colleague joins. English only. 3 of 14 web calls never connected.
- **Tool error (13) and slow tool (14, 10.7 s) pass** on temporary test copies: each gives the failure line and a colleague offer. **Not run:** repeated PNR (20).

## Links
[Prompt](../agent/prompt.md) · [Tool JSON](../agent/tools.json) · [Config](../agent/config.json) · [Test cases](../tests/evals.csv) · [Test log](../tests/results.md) · [Transcripts](../tests/transcripts/) · [Failures](../tests/failures.md) · [Decisions](decisions.md)
