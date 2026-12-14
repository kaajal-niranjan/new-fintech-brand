export default function Spinner({ label = "Loading…" }) {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "grid",
        placeItems: "center",
        fontFamily: "var(--display, sans-serif)",
        color: "var(--muted, #64748b)"
      }}
      role="status"
      aria-live="polite"
    >
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 42,
            height: 42,
            margin: "0 auto 14px",
            borderRadius: 12,
            border: "3px solid rgba(37,99,235,.18)",
            borderTopColor: "#2563eb",
            animation: "nfb-spin .8s linear infinite"
          }}
        />
        {label}
      </div>
      <style>{`@keyframes nfb-spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
