import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioRecorder } from '../audio/audioRecorder';
import { DeepgramStreamingClient } from '../transcription/deepgramClient';

export type TranscriptionStatus = 'idle' | 'connecting' | 'recording' | 'error';

type UseTranscriptionResult = {
  status: TranscriptionStatus;
  error: string | null;
  finalText: string;
  partialText: string;
  apiKeyPresent: boolean;
  setApiKey: (apiKey: string) => void;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
};

const LOCALSTORAGE_API_KEY = 'deepgramApiKey';

export function useTranscription(): UseTranscriptionResult {
  const [status, setStatus] = useState<TranscriptionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [finalText, setFinalText] = useState('');
  const [partialText, setPartialText] = useState('');
  const [runtimeApiKey, setRuntimeApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCALSTORAGE_API_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const dgRef = useRef<DeepgramStreamingClient | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);

  const envApiKey = (import.meta.env.VITE_DEEPGRAM_API_KEY as string | undefined) ?? '';
  const apiKey = envApiKey || runtimeApiKey;
  const apiKeyPresent = Boolean(apiKey);

  const setApiKey = useCallback((nextKey: string) => {
    const trimmed = nextKey.trim();
    setRuntimeApiKey(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem(LOCALSTORAGE_API_KEY, trimmed);
      } else {
        localStorage.removeItem(LOCALSTORAGE_API_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const clear = useCallback(() => {
    setFinalText('');
    setPartialText('');
    setError(null);
    if (status === 'error') setStatus('idle');
  }, [status]);

  const start = useCallback(async () => {
    if (status === 'connecting' || status === 'recording') return;

    setError(null);
    setStatus('connecting');

    const dg = new DeepgramStreamingClient();
    dgRef.current = dg;

    const recorder = new AudioRecorder({
      onAudioChunk: (pcm) => {
        dg.sendAudio(pcm);
      },
      onError: (msg) => {
        setError(msg);
        setStatus('error');
      },
    });
    recorderRef.current = recorder;

    dg.connect(
      apiKey,
      { language: 'en', model: 'nova-2' },
      {
        onOpen: () => {
          setStatus('recording');
        },
        onClose: () => {
          // If we weren't explicitly stopped, treat as error.
          setStatus((s) => (s === 'recording' || s === 'connecting' ? 'idle' : s));
          setPartialText('');
        },
        onError: (msg) => {
          setError(msg);
          setStatus('error');
        },
        onTranscript: ({ isFinal, text }) => {
          if (!text) return;
          if (isFinal) {
            setFinalText((prev) => {
              const space = prev.trim().length > 0 ? ' ' : '';
              return `${prev}${space}${text}`;
            });
            setPartialText('');
          } else {
            setPartialText(text);
          }
        },
      }
    );

    await recorder.start();
  }, [apiKey, status]);

  const stop = useCallback(async () => {
    if (status !== 'recording' && status !== 'connecting') return;

    setStatus('idle');

    const recorder = recorderRef.current;
    recorderRef.current = null;
    await recorder?.stop();

    const dg = dgRef.current;
    dgRef.current = null;
    dg?.close();

    setPartialText('');
  }, [status]);

  useEffect(() => {
    return () => {
      void (async () => {
        const recorder = recorderRef.current;
        recorderRef.current = null;
        await recorder?.stop();

        const dg = dgRef.current;
        dgRef.current = null;
        dg?.close();
      })();
    };
  }, []);

  // Keep stable identity for consumers.
  return useMemo(
    () => ({
      status,
      error,
      finalText,
      partialText,
      apiKeyPresent,
      setApiKey,
      start,
      stop,
      clear,
    }),
    [apiKeyPresent, clear, error, finalText, partialText, setApiKey, start, status, stop]
  );
}
