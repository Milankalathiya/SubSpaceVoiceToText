type TranscriptViewProps = {
  finalText: string;
  partialText: string;
};

export function TranscriptView(props: TranscriptViewProps) {
  const { finalText, partialText } = props;

  return (
    <div
      style={{
        border: '1px solid #333',
        borderRadius: 8,
        padding: 12,
        minHeight: 180,
        whiteSpace: 'pre-wrap',
        background: '#0b1220',
        color: '#e5e7eb',
      }}
    >
      <div>{finalText || 'Start push-to-talk to transcribe.'}</div>
      {partialText ? (
        <div style={{ opacity: 0.7, marginTop: 8 }}>{partialText}</div>
      ) : null}
    </div>
  );
}
