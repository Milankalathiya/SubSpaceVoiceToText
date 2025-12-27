import { useMemo, useState } from 'react'
import './App.css'
import { ErrorBanner } from './components/ErrorBanner'
import { PushToTalkButton } from './components/PushToTalkButton'
import { TranscriptView } from './components/TranscriptView'
import { useTranscription } from './hooks/useTranscription'
import { writeText as tauriWriteText } from '@tauri-apps/plugin-clipboard-manager'

function App() {
  const { status, error, finalText, partialText, apiKeyPresent, setApiKey, start, stop, clear } =
    useTranscription()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [apiKeyInput, setApiKeyInput] = useState('')

  const fullText = useMemo(() => {
    const f = finalText.trim()
    const p = partialText.trim()
    if (!f && !p) return ''
    if (!f) return p
    if (!p) return f
    return `${f} ${p}`
  }, [finalText, partialText])

  const canCopy = fullText.trim().length > 0
  const isRecording = status === 'recording'
  const isConnecting = status === 'connecting'
  const canRecord = apiKeyPresent && !isConnecting

  async function copyToClipboard() {
    if (!canCopy) return
    try {
      try {
        await tauriWriteText(fullText)
      } catch {
        await navigator.clipboard.writeText(fullText)
      }
      setCopyStatus('copied')
      window.setTimeout(() => setCopyStatus('idle'), 1200)
    } catch {
      setCopyStatus('failed')
      window.setTimeout(() => setCopyStatus('idle'), 2000)
    }
  }

  return (
    <div style={{ padding: 16, maxWidth: 900, margin: '0 auto' }}>
      <h2 style={{ margin: 0 }}>SubSpace Voice</h2>
      <div style={{ opacity: 0.8, marginTop: 6, marginBottom: 14, fontSize: 14 }}>
        Hold the button to talk. Audio is streamed to Deepgram for real-time transcription.
      </div>

      {!apiKeyPresent ? (
        <div
          style={{
            border: '1px solid #333',
            borderRadius: 8,
            padding: 12,
            background: '#0b1220',
            color: '#e5e7eb',
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 14, marginBottom: 8 }}>
            Deepgram API key is not set. Paste it below (stored locally on this device).
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Deepgram API key"
              type="password"
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid #444',
                background: '#111827',
                color: 'white',
              }}
            />
            <button
              type="button"
              onClick={() => {
                setApiKey(apiKeyInput)
                setApiKeyInput('')
              }}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid #444',
                background: '#111827',
                color: 'white',
                cursor: 'pointer',
              }}
            >
              Save
            </button>
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 8 }}>
            Optional alternative: set <code>VITE_DEEPGRAM_API_KEY</code> in a <code>.env</code> file and
            restart the dev server.
          </div>
        </div>
      ) : null}

      {error ? <ErrorBanner message={error} onDismiss={clear} /> : null}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
        <PushToTalkButton
          isRecording={isRecording}
          isDisabled={!canRecord}
          onStart={() => {
            void start()
          }}
          onStop={() => {
            void stop()
          }}
        />

        <button
          type="button"
          onClick={() => void copyToClipboard()}
          disabled={!canCopy}
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            border: '1px solid #444',
            background: '#111827',
            color: 'white',
            cursor: canCopy ? 'pointer' : 'not-allowed',
          }}
        >
          {copyStatus === 'copied'
            ? 'Copied'
            : copyStatus === 'failed'
              ? 'Copy failed'
              : 'Copy'}
        </button>

        <button
          type="button"
          onClick={clear}
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            border: '1px solid #444',
            background: 'transparent',
            color: 'white',
            cursor: 'pointer',
          }}
        >
          Clear
        </button>

        <div style={{ marginLeft: 'auto', fontSize: 13, opacity: 0.8 }}>
          Status: {status}
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <TranscriptView finalText={finalText} partialText={partialText} />
      </div>

      {isConnecting ? (
        <div style={{ marginTop: 10, fontSize: 13, opacity: 0.8 }}>Connecting to Deepgram…</div>
      ) : null}
    </div>
  )
}

export default App
