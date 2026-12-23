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
- **Hindi as a second language with Bolna's built-in `multilingual_config`, opening in English, `language_switch_trigger: requested_or_auto_detected`** · Bolna's docs say switching is done by its own detector, which needs a full Hindi or Hinglish sentence and ignores "haan", "ok", PNRs and numbers; that matches "switch on Hindi, stay unless they switch back" · switching is not in our prompt, so we cannot tune it beyond the trigger setting.
- **Hindi STT: Sarvam `saaras:v4`, fallback Deepgram `nova-3` (`hi`)** · Bolna's Hindi page calls Sarvam usually the strongest choice for Indian callers and code-mixed speech, and `saaras:v4` is the only Sarvam model that reads our PNR and name keywords; Deepgram takes `hi` on nova-3 and is a different vendor · Sarvam adds a second STT vendor to the call path.
- **Hindi voice: Sarvam `bulbul:v3` "Simran" (female, matches Riya), fallback ElevenLabs "Monika Sogam - Friendly Customer Care Agent"** · Bolna's Indian-language guidance recommends Sarvam for native Hindi; the account has `bulbul:v3` but not `bulbul:v4-flash`; the fallback is a different vendor with a Hindi customer-care voice · English and Hindi sound like two different voices.
- **English keeps its STT and voice unchanged** · the English turns already pass 24 chat tests · none.
- **Separate Hindi prompt `agent/prompt.hi.md`, written in Devanagari with the same sections and rules as the English one** · Bolna's docs say to write each language's prompt in its native script · two prompts must be kept in step by hand after every rule change.
- **PNR, seat, flight and refund numbers stay in English letters and digits, one character at a time; amounts, dates and times in Hindi** · callers read codes off English tickets, and Hindi amounts and dates sound natural · a Hindi voice may still read the digits with a Hindi accent; check on a web call.
- **Filler lines, "Are you still there?" and the hand-in line have English and Hindi versions** · Bolna picks the variant for the language being spoken; without them a Hindi caller hears English mid-call · none.
- **"Hard rules" section near the top of both prompts, each with one example exchange** · three live rules were ignored in chat; models follow a short, early rule with a worked example more reliably than a long rule list · if one more retest fails, it becomes a known limit, not more tuning.
- **Flight numbers written "6 E 4 5 3" in both prompts** · one ID rule for every language · English speech is unchanged, the same "six E, four five three".
- **Hindi prompt uses gender-neutral forms for the passenger** · run 5 called a male passenger "चाहेंगी" · none.

- **No self-hosted call page; graders use Bolna's own web call** · the Mesa team confirmed on 23 December that it is not needed; deleting the hosted project also removed the Bolna key stored there, and `webcall/` is gone · no public link of our own, so testers need access to Bolna's dashboard.- **No web-call latency or voice cost in the one-pager** · 3 web calls, 0 connected; CLAUDE.md says never present an estimate as measured · the one-pager shows chat LLM and tool hops only, labelled as chat.
- **Grade each test on its latest run; keep every run in the history and transcripts** · shows the fixes worked without hiding earlier failures · a test that passed earlier and failed later shows its latest grade.
- **English only on calls: language switching locked** · the detector switched an English caller to Hindi twice, and Bolna has only "auto", "caller asks" or "locked" · English reliability first; Hindi is a known limit (config and prompt kept for later).
- **Voice buffer 100 characters, down from 200** · the biggest hop in web calls was waiting for 200 characters of LLM text · first audio about 0.5 s sooner after tools; risk of choppier speech, which the docs say starts below 100.
- **Hindi removed entirely (prompt, Sarvam speech-to-text and voice, switching, Hindi fillers, tests 32 to 35)** · on voice calls Hindi caused false language switches and garbled PNRs · English only: Deepgram nova-3 and ElevenLabs Nainsi.
- **English speech-to-text fallback is Deepgram nova-2, not Sarvam** · Sarvam left with Hindi; CLAUDE.md asks for one fallback each · same vendor, so a Deepgram-wide outage has no fallback.
- **Endpointing 500 ms, up from 300** · no PNR was cut off at 300 ms in 4 web calls, but Bolna logs no word timings, so pause length can't be measured; 500 ms is the top of the docs' range for callers who get cut off · every reply starts about 0.2 s later.
- **Letters A to Z as speech-to-text keywords** · "eight" was heard as "a" once · single-letter keywords may bias other short words toward letters.
- **Placeholders in every prompt example; the PNR spelling example uses a made-up AB1C2D** · the agent copied seat 2 2 A from an example into an invented booking · examples are less concrete; the spelling example needs real letters, so it uses a PNR that is not in the API.
- **Deploy scan for booking values in the prompt and tool text** · keeps examples from drifting back · HTTP codes like 404 and the year 2026 are allowed.
