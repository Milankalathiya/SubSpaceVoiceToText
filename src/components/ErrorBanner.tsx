type ErrorBannerProps = {
  message: string;
  onDismiss?: () => void;
};

export function ErrorBanner(props: ErrorBannerProps) {
  const { message, onDismiss } = props;

  return (
    <div
      style={{
        background: '#7f1d1d',
        color: 'white',
        padding: '10px 12px',
        borderRadius: 8,
        border: '1px solid #ef4444',
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        alignItems: 'center',
      }}
    >
      <div style={{ fontSize: 14 }}>{message}</div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          style={{
            border: '1px solid rgba(255,255,255,0.5)',
            background: 'transparent',
            color: 'white',
            borderRadius: 6,
            padding: '6px 10px',
            cursor: 'pointer',
          }}
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
