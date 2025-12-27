# SubSpace Voice (Wispr Flow-style Push-to-Talk)

Functional desktop voice-to-text app (core workflow clone of Wispr Flow):

- Push-to-talk button (press/hold to record, release to stop)
- Captures microphone audio via Web Audio API
- Streams audio to Deepgram (WebSocket streaming)
- Displays live partial + final transcripts
- Copy transcript to clipboard
- Graceful error handling for mic + network + Deepgram failures

UI is intentionally minimal; focus is on correctness and architecture.

## Tech stack

- Tauri (desktop shell)
- React + TypeScript (Vite)
- Web Audio API (microphone capture)
- Deepgram Streaming Speech-to-Text (WebSocket)

## Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Configure Deepgram API key

Create a `.env` file in the project root:

```bash
VITE_DEEPGRAM_API_KEY=YOUR_DEEPGRAM_API_KEY
```

Notes:

- The key is read in the frontend using `import.meta.env.VITE_DEEPGRAM_API_KEY`.
- `.env` is gitignored; use `.env.example` as a reference.

### 3) Run the desktop app

```bash
npm run tauri:dev
```

### 4) Build a release bundle

```bash
npm run tauri:build
```

## How it works (architecture)

Project structure:

```text
src/
  components/
    PushToTalkButton.tsx
    TranscriptView.tsx
    ErrorBanner.tsx
  audio/
    audioRecorder.ts
  transcription/
    deepgramClient.ts
  hooks/
    useTranscription.ts
  App.tsx
  main.tsx

src-tauri/
  tauri.conf.json
  src/lib.rs
  capabilities/default.json
```

### UI Layer (`src/components/*`, `src/App.tsx`)

- Renders push-to-talk controls, transcript output, copy/clear buttons, status, and errors.

### Audio Layer (`src/audio/audioRecorder.ts`)

- Requests microphone permissions with `getUserMedia`.
- Captures audio using `AudioWorklet`.
- Resamples to **16kHz**, converts to **LINEAR16 (PCM 16-bit)**.
- Emits fixed-ish chunks (default ~250ms) for streaming.

### Transcription Layer (`src/transcription/deepgramClient.ts`)

- Creates a Deepgram WebSocket connection to `/v1/listen`.
- Sends the API key using `Sec-WebSocket-Protocol` (browser-compatible) as:

  - `new WebSocket(url, ['token', apiKey])`

- Sends binary PCM chunks to Deepgram.
- Parses partial/final transcript messages and emits updates.

### Desktop Layer (Tauri)

- Keeps Rust backend minimal.
- Adds Tauri Clipboard plugin (`tauri-plugin-clipboard-manager`) and enables `clipboard-manager:allow-write-text`.
- Copy uses Tauri clipboard plugin when available, and falls back to `navigator.clipboard`.

## Known limitations

- No global hotkey / background capture (push-to-talk is in-app only).
- Simple linear resampling (not the highest quality, but adequate for STT).
- No speaker diarization, custom vocabulary, or multi-language UI.
- Network hiccups will interrupt the WebSocket; reconnect logic can be extended.

## Assumptions

- You provide a valid Deepgram API key.
- You want English transcription by default.
- Default system microphone is acceptable.

## Why Tauri + Deepgram

- **Tauri** gives a small, cross-platform desktop shell with a web UI and controlled native capabilities.
- **Deepgram** provides robust streaming STT with low-latency interim results over WebSockets.

