export type DeepgramTranscriptUpdate = {
  isFinal: boolean;
  text: string;
};

export type DeepgramClientCallbacks = {
  onOpen: () => void;
  onClose: () => void;
  onError: (message: string) => void;
  onTranscript: (update: DeepgramTranscriptUpdate) => void;
};

export type DeepgramClientOptions = {
  language?: string;
  model?: string;
};

export class DeepgramStreamingClient {
  private ws: WebSocket | null = null;

  connect(apiKey: string, options: DeepgramClientOptions, callbacks: DeepgramClientCallbacks): void {
    if (!apiKey) {
      callbacks.onError('Missing Deepgram API key. Set VITE_DEEPGRAM_API_KEY in your environment.');
      return;
    }

    const language = options.language ?? 'en';
    const model = options.model ?? 'nova-2';

    const params = new URLSearchParams({
      encoding: 'linear16',
      sample_rate: '16000',
      channels: '1',
      language,
      model,
      interim_results: 'true',
      punctuate: 'true',
      smart_format: 'true',
    });

    // Browsers cannot set Authorization headers in the WebSocket handshake.
    // Deepgram supports sending the API key via Sec-WebSocket-Protocol.
    const url = `wss://api.deepgram.com/v1/listen?${params.toString()}`;
    this.ws = new WebSocket(url, ['token', apiKey]);
    this.ws.binaryType = 'arraybuffer';

    this.ws.onopen = () => callbacks.onOpen();
    this.ws.onclose = () => callbacks.onClose();
    this.ws.onerror = () => callbacks.onError('Deepgram connection error. Check network/API key.');

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(typeof event.data === 'string' ? event.data : '');

        // Deepgram sends different message types; we only care about transcripts.
        const channel = data?.channel;
        const alternatives = channel?.alternatives;
        const transcript = alternatives?.[0]?.transcript;
        if (typeof transcript !== 'string') return;

        const isFinal = Boolean(data?.is_final);
        callbacks.onTranscript({ isFinal, text: transcript });
      } catch {
        // Ignore non-JSON messages.
      }
    };
  }

  sendAudio(pcm16kMonoLinear16: ArrayBuffer): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(pcm16kMonoLinear16);
  }

  finish(): void {
    // Let Deepgram know we're done sending audio.
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'CloseStream' }));
      } catch {
        // ignore
      }
    }
  }

  close(): void {
    this.finish();

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
