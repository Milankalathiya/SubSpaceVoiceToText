export type AudioChunkHandler = (pcm16kMonoLinear16: ArrayBuffer) => void;

export type AudioRecorderState = 'idle' | 'recording';

type AudioRecorderOptions = {
  onAudioChunk: AudioChunkHandler;
  onError: (message: string) => void;
  chunkMs?: number;
};

const TARGET_SAMPLE_RATE = 16000;

function clampToInt16(sample: number): number {
  const s = Math.max(-1, Math.min(1, sample));
  return s < 0 ? s * 0x8000 : s * 0x7fff;
}

function floatTo16BitPCM(float32: Float32Array): Int16Array {
  const out = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    out[i] = clampToInt16(float32[i]);
  }
  return out;
}

function resampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === TARGET_SAMPLE_RATE) return input;

  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outputLength = Math.round(input.length / ratio);
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const origin = i * ratio;
    const left = Math.floor(origin);
    const right = Math.min(input.length - 1, left + 1);
    const t = origin - left;
    output[i] = input[left] * (1 - t) + input[right] * t;
  }

  return output;
}

function createWorkletModuleUrl(): string {
  const processorCode = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const channel0 = input[0];
    if (!channel0) return true;

    // Copy to avoid transferring a view backed by a recycled buffer.
    const copy = new Float32Array(channel0.length);
    copy.set(channel0);

    this.port.postMessage(copy, [copy.buffer]);
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`;

  const blob = new Blob([processorCode], { type: 'application/javascript' });
  return URL.createObjectURL(blob);
}

export class AudioRecorder {
  private opts: Required<AudioRecorderOptions>;

  private state: AudioRecorderState = 'idle';
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;

  private buffered: Float32Array[] = [];
  private bufferedSamples = 0;

  private workletUrl: string | null = null;

  constructor(options: AudioRecorderOptions) {
    this.opts = {
      chunkMs: 250,
      ...options,
    };
  }

  getState(): AudioRecorderState {
    return this.state;
  }

  async start(): Promise<void> {
    if (this.state === 'recording') return;

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch {
      this.opts.onError('Microphone permission denied or unavailable.');
      return;
    }

    try {
      this.audioContext = new AudioContext();
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      this.workletUrl = createWorkletModuleUrl();
      await this.audioContext.audioWorklet.addModule(this.workletUrl);

      this.workletNode = new AudioWorkletNode(this.audioContext, 'pcm-capture-processor');
      this.workletNode.port.onmessage = (event) => {
        const chunk = event.data as Float32Array;
        this.buffered.push(chunk);
        this.bufferedSamples += chunk.length;
        this.flushIfReady();
      };

      // We don't need audible output; connecting to destination keeps graph alive.
      this.sourceNode.connect(this.workletNode);
      this.workletNode.connect(this.audioContext.destination);

      this.state = 'recording';
    } catch {
      this.opts.onError('Failed to start audio capture.');
      await this.stop();
    }
  }

  private flushIfReady(): void {
    if (!this.audioContext) return;

    const inputRate = this.audioContext.sampleRate;
    const chunkSamplesAtInputRate = Math.max(1, Math.round((inputRate * this.opts.chunkMs) / 1000));

    if (this.bufferedSamples < chunkSamplesAtInputRate) return;

    const combined = new Float32Array(this.bufferedSamples);
    let offset = 0;
    for (const part of this.buffered) {
      combined.set(part, offset);
      offset += part.length;
    }

    this.buffered = [];
    this.bufferedSamples = 0;

    const resampled = resampleTo16k(combined, inputRate);
    const pcm16 = floatTo16BitPCM(resampled);

    this.opts.onAudioChunk(pcm16.buffer);
  }

  async stop(): Promise<void> {
    if (this.state === 'idle') return;

    this.state = 'idle';

    try {
      this.workletNode?.disconnect();
      this.sourceNode?.disconnect();
    } catch {
      // ignore
    }

    this.workletNode = null;
    this.sourceNode = null;

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) track.stop();
      this.mediaStream = null;
    }

    if (this.audioContext) {
      try {
        await this.audioContext.close();
      } catch {
        // ignore
      }
      this.audioContext = null;
    }

    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl);
      this.workletUrl = null;
    }

    // Reset buffers
    this.buffered = [];
    this.bufferedSamples = 0;
  }
}
