# Architecture

## Components

```mermaid
flowchart LR
  Caller["Caller on Bolna web call or chat<br/>(Bolna dashboard)"]

  subgraph Bolna["Bolna agent adc6cd75…"]
    STT["STT: Deepgram nova-3 (en), endpointing 500 ms<br/>fallback: Deepgram nova-2"]
    LLM["LLM: gpt-4.1-mini, temp 0.2<br/>fallback: gpt-4o-mini<br/>prompt: agent/prompt.md"]
    TTS["TTS: ElevenLabs Nainsi (Indian English)<br/>fallback: Polly Kajal"]
    Tools["Tools: agent/tools.json"]
    Ext["Extractions after the call:<br/>call_outcome, pnr, new_flight,<br/>seat, refund_id"]
  end

  Mesa["Mesa mock airline API<br/>/v1/airline/bookings · alternatives<br/>rebook · refund"]

  Caller -. "audio or text" .-> STT
  STT --> LLM --> TTS
  TTS -. audio .-> Caller
  LLM -- "function calls" --> Tools
  Tools -- "HTTPS + Bearer MESA key" --> Mesa
  LLM -- "handover line, then hang up" --> End["Call ends"]
  LLM --> Ext
```

## Call flow

```mermaid
flowchart TD
  A["Welcome: Riya, AI assistant from IndiGo,<br/>asks PNR + last name"] --> B["Read PNR back once,<br/>B as in Bombay"]
  B -- "caller says yes" --> C{"get_booking"}
  B -- "caller corrects" --> B
  C -- 404 --> D{"First failure?"}
  D -- yes --> B
  D -- no --> T["Handover: passing your call to a colleague,<br/>then end the call (no tool call)"]
  C -- "401 / 5xx / timeout" --> F["Failure line, offer colleague"] --> T
  C -- "200, not cancelled" --> Z["Flight unchanged, close"]
  C -- "200, cancelled" --> E["Explain flight, route, date, time,<br/>reason from status_reason; apologise;<br/>rebook or refund"]
  E --> G{"get_alternative_flights"}
  G --> H["Offer only options with free seats (max 3)"]
  H --> I{"Passenger"}
  I -- "picks one" --> J["Read back flight, date, time<br/>wait for a clear yes"]
  J -- "maybe / question / silence" --> J
  J -- "clear yes" --> K{"rebook_flight (once)"}
  K -- 409 --> H
  K -- 200 --> L["Read flight, date, time, seat;<br/>PNR stays the same"]
  I -- "declines all" --> M["Offer full refund of fare_paid_inr"]
  M -- "clear yes" --> N{"refund_booking (once)"}
  N -- 200 --> O["Read amount, timeline, refund number"]
  I -- "asks for a person" --> T
  L --> Q["Anything else? Thank you, goodbye"]
  O --> Q
```

Rebook and refund never happen on the same call. The mock API does not enforce this, so the prompt and tool descriptions do.
