export default function Campo({ label, error, ...props }) {
  return (
    <label className="campo">
      <span>{label}</span>
      <input {...props} aria-invalid={Boolean(error)} />
      {error && <small className="error-campo">{error}</small>}
    </label>
  );
}
