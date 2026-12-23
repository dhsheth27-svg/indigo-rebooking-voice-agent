# Failures

| When | What broke | Cause | Fix |
|---|---|---|---|
| Deploy 1 | `POST /v2/agent` returned 400 | Bolna does not offer language `en-IN` for Deepgram nova-3 | Use `en`. Indian names and PNRs are covered by the STT keywords instead |
| Deploy 2 | `POST /dispositions/` returned 422 | Endpoint wants `agent_id`, not `agent_ids` as the skill showed | Send `agent_id` |
| Evals | `tests/evals.csv` columns shifted | Unquoted commas in the tool-call column | Quote that column; check parses 20 rows x 7 columns |
| Secret scan | A folder scan for the transfer number missed `backups/live-after-deploy.json` | `grep -I` skips files it guesses are binary | Scan with `grep -a` (all files as text); backups are git-ignored and were never pushed |
| Run 1, tests 3 and 11 | Agent said it could not connect the passenger to a colleague | Transfer tool removed / unreachable, prompt still promised a transfer | Spoken handover line, then end the call (Mesa team, 23 December) |
| Run 1, test 8 | "Maybe the morning one?" matched only option one; option three (7:15 AM Saturday) is also morning | Prompt did not define "morning" and let the agent pick | Define morning as before 12 PM; if more than one fits, name them and ask which; never pick |
| Run 1, test 19 | After two refund refusals the agent pushed flights again | No rule for an insisted refund | On the second refusal: options in one short line, then "Or would you prefer the full refund?" |
| Run 1, test 5 | With one free option it said "Option two" | It repeated the API message's option number | Say "I have one flight with free seats" without the option number |
| Deploy, 11:19 IST | `PUT /dispositions/{id}` returned 422 | Bolna now says `model` is set on the extraction category, not the disposition (the same call worked at 11:07) | Stop sending `model`; extractions keep the category's default model |
| Run 3, test 30 | After refund_booking succeeded, the caller asked for the 5:45 PM flight and the agent called rebook_flight: both writes on one call | The "never both" rule was there, but a new clear yes overrode it; the write tools' descriptions did not forbid a second write | "Booking is final" rule in the prompt and in both write tools: after any write succeeds, no write tool again; state what is done, offer a colleague |
| Run 3, test 31 | After rebook_flight succeeded, "Wait, option 3!" led to a second rebook_flight | "Changed mind" rule did not say it applies only before the write | Same "booking is final" rule; "changed mind" now applies only before the write |
| Run 3, test 30 | After "Neither", the agent read the options again before offering the refund | The insisted-refund rule told it to re-read options | Clearly declined every option → straight to the refund offer with the amount |
| Run 3, test 24 | Caller without a PNR kept asking; agent kept asking for the PNR and never offered a colleague | No limit on attempts without a PNR | After the second attempt without PNR and last name, offer a colleague |
| Deploy, 11:40 IST (avoided) | The "task settings" check compared values with `===`, so it would fail once "Are you still there?" became an English and Hindi pair | Objects are never `===` | The check now compares JSON text |
| Run 4, test 31 | After the booking was final, the first reply to "Wait, option 3!" asked "Shall I move you to this flight instead?" (no second write) | Rule said "do not ask for a yes" but not that the first reply must state the booking | First reply must state flight, date, time and seat and offer a colleague; never ask to move instead (English and Hindi) |
| Run 4, test 24 | Second request without a PNR got another "please provide" and no colleague offer | Rule said "offer a colleague" without a fixed line | Second attempt ends with exactly "I can connect you to a colleague who can help. Would you like that?" (Hindi version too) |
