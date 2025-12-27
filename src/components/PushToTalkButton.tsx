type PushToTalkButtonProps = {
  isRecording: boolean;
  isDisabled?: boolean;
  onStart: () => void;
  onStop: () => void;
};

export function PushToTalkButton(props: PushToTalkButtonProps) {
  const { isRecording, isDisabled, onStart, onStop } = props;

  return (
    <button
      type="button"
      disabled={isDisabled}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onStart();
      }}
      onPointerUp={() => onStop()}
      onPointerCancel={() => onStop()}
      onPointerLeave={() => {
        if (isRecording) onStop();
      }}
      style={{
        padding: '12px 16px',
        borderRadius: 8,
        border: '1px solid #444',
        background: isRecording ? '#b91c1c' : '#111827',
        color: 'white',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        minWidth: 180,
      }}
    >
      {isRecording ? 'Recording... (release to stop)' : 'Hold to Talk'}
    </button>
  );
}
