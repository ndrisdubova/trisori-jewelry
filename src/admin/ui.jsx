import { useEffect, useId, useRef, useState } from 'react';

// Small building blocks shared by the admin pages.

export function PageHead({ title, sub, children }) {
  return (
    <header className="a-head">
      <div>
        <h1 className="a-title">{title}</h1>
        {sub ? <p className="a-sub">{sub}</p> : null}
      </div>
      {children ? <div className="a-head__actions">{children}</div> : null}
    </header>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`a-switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="a-switch__knob" />
    </button>
  );
}

export function Field({ label, error, hint, children, wide }) {
  return (
    <label className={`a-field ${wide ? 'a-field--wide' : ''} ${error ? 'has-error' : ''}`}>
      <span className="a-field__label">{label}</span>
      {children}
      {error ? <span className="a-field__error">{error}</span> : hint ? <span className="a-field__hint">{hint}</span> : null}
    </label>
  );
}

export function Empty({ children }) {
  return <p className="a-empty">{children}</p>;
}

// A simple dialog. With `input`, it asks for a value (e.g. a password) and passes it to onConfirm,
// which may throw to show an error.
export function Dialog({ title, text, confirmLabel = 'Confirm', danger, input, onConfirm, onClose }) {
  const id = useId();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    (input ? inputRef : cancelRef).current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [input, onClose]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await onConfirm(value);
      onClose();
    } catch (err) {
      setError(err.message);
      inputRef.current?.select();
    }
  };

  return (
    <div className="a-dialog" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="a-dialog__box" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} onSubmit={submit}>
        <h2 id={`${id}-t`} className="a-dialog__title">
          {title}
        </h2>
        {text ? <p className="a-dialog__text">{text}</p> : null}
        {input ? (
          <Field label={input.label} error={error}>
            <input
              ref={inputRef}
              type={input.type ?? 'text'}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError('');
              }}
              autoComplete="off"
            />
          </Field>
        ) : error ? (
          <p className="a-field__error">{error}</p>
        ) : null}
        <div className="a-dialog__actions">
          <button ref={cancelRef} type="button" className="a-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`a-btn ${danger ? 'a-btn--danger' : 'a-btn--primary'}`}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
