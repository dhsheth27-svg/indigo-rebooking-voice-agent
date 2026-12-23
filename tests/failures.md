# Failures

| When | What broke | Cause | Fix |
|---|---|---|---|
| Deploy 1 | `POST /v2/agent` returned 400 | Bolna does not offer language `en-IN` for Deepgram nova-3 | Use `en`. Indian names and PNRs are covered by the STT keywords instead |
| Deploy 2 | `POST /dispositions/` returned 422 | Endpoint wants `agent_id`, not `agent_ids` as the skill showed | Send `agent_id` |
| Evals | `tests/evals.csv` columns shifted | Unquoted commas in the tool-call column | Quote that column; check parses 20 rows x 7 columns |
| Secret scan | A folder scan for the transfer number missed `backups/live-after-deploy.json` | `grep -I` skips files it guesses are binary | Scan with `grep -a` (all files as text); backups are git-ignored and were never pushed |
