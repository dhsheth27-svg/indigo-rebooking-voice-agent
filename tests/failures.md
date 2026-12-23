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
