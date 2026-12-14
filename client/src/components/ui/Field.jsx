export default function Field({ label, htmlFor, hint, error, children, className = "", ...rest }) {
  return (
    <div className={`field${className ? ` ${className}` : ""}`} {...rest}>
      {label ? <label htmlFor={htmlFor}>{label}</label> : null}
      {children}
      {error ? <p className="error-text">{error}</p> : null}
      {hint ? <p className="help">{hint}</p> : null}
    </div>
  );
}
