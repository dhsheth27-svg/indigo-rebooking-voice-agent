# Decisions

Each entry: choice · reason · trade-off.

- **New repo `indigo-rebooking`** · clean start for one agent and one public repo · the old `voice-agent` folder is left untouched.
- **Prompt in plain English, short sections** · CLAUDE.md asks for short English turns; Bolna's prompt skill asks for Hindi-first numbered sections · less like Bolna's house style, easier to read and test.
- **Full PUT on every deploy, with a backup first** · Bolna's PATCH cannot change tools, LLM or task settings · a bad deploy replaces everything, so `backups/` keeps each previous version.
- **Tools as `tools` + `tools_params`** · the v2 agent API keeps call details apart from the function definitions · the repo's `tools.json` stays in the brief's paste format; the deploy script splits it.
- **No `X-Mesa-Soft-Errors` header yet** · CLAUDE.md adds it only if Bolna hides error bodies from the LLM · must be checked in chat with Kumar (404) before relying on it.
- **STT language `en`, not `en-IN`** · Bolna rejects `en-IN` for nova-3 · Indian names and PNRs rely on the keywords list.
- **Voice: ElevenLabs "Nainsi - Conversational" (Indian female)** · Indian English accent, turbo model for speed · not yet heard on a call.
- **Fallbacks: LLM gpt-4o-mini, STT Sarvam saaras:v3, TTS Polly Kajal (en-IN neural)** · one each as CLAUDE.md asks, from voices this account lists · LLM fallback is the same provider (OpenAI), so it covers a model outage, not an OpenAI outage.
- **Telephony provider `plivo`** · Bolna's example for Indian calls; web calls do not use it · untested until a phone call is placed.
- **Call length 300 s** · CLAUDE.md asks for a 5-minute limit on the public page · long calls with many changes of mind may be cut.
- **Extractions as Bolna dispositions** · Bolna docs say legacy extraction was removed and dispositions power extractions · existing dispositions are not updated by the deploy script.
- **API keeps no state** · rebook and refund on the same PNR both succeed · the "never both" rule rests on the prompt alone.
- **Web call via a Vercel function that mints a Bolna session** · keeps the Bolna key on the server; no Bolna login for visitors · Bolna calls the Web Call SDK a beta; it works on this account today.
- **Rate limit in memory: 3 starts per IP per 10 minutes, 30 per hour overall** · stops casual abuse of our credit with no extra service · resets on a Vercel cold start.
- **5-minute cap twice: agent `call_terminate` 300 s and a page timer** · CLAUDE.md asks for 5 minutes · a long legitimate call is cut at 5 minutes.
- **README links the prompt and tool JSON instead of copying them** · one source of truth; copies would drift after each prompt fix · the reader clicks once more.
- **Mermaid diagrams in `docs/architecture.md`** · GitHub draws them, no image files to keep in sync · they show the design, not live config; `agent/config.json` is the truth.
- **`tests/results.md` starts empty** · a case is only "pass" with channel, execution ID and a reason · the log looks thin until tests are run.
- **No Transfer Call; spoken handover, then the call ends** · the Mesa team's instruction on 23 December: the agent does not transfer, it says it is passing the call to a colleague and the call ends, with no phone number · no colleague actually joins, so the passenger must be called back outside this system; the tool, the number and its deploy check were removed everywhere.
- **Handover logged as `transferred`, or `verify_failed` after two failed checks** · the same Mesa instruction · `call_outcome` reads the handover line, not a telephony event, so it relies on the agent saying the exact line.
- **Deploy script now updates existing extractions (`PUT /dispositions/{id}`, scoped to the agent)** · the `call_outcome` rules changed and the old script skipped existing ones · an edit to a shared disposition makes a private copy for this agent.
- **"Morning" means departing before 12 PM on any day** · the 7:15 AM Saturday flight is also a morning flight, and the agent must not pick between them · a caller who means "tomorrow morning" is asked one extra question.
- **Booking is final after the first successful write** · chat tests 30 and 31 showed a second write on one call when the caller changed their mind after a refund or rebook · a caller who really wants a change must go to a colleague; the agent cannot undo or swap.
- **The rule sits in both the prompt and the write tools' descriptions** · the model reads tool descriptions at the moment it decides to call a tool · the same text lives in two places and must be kept in step.
- **Deploy check compares tool descriptions, not only names** · a description change is a behaviour change and must be confirmed live · none.
- **"Declined every option" goes straight to the refund offer** · re-reading options the caller just refused sounds like not listening · a caller who said "neither" by mistake hears no options again unless they ask.
- **Offer a colleague after two attempts without a PNR and last name** · stops fishing for booking details and gives a way out · a real passenger who lost the PNR ends with a handover.
