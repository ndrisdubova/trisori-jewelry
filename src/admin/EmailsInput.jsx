import { useId, useState } from 'react';
import { X } from 'lucide-react';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Email addresses as removable chips. Type or paste them (commas, spaces or new lines between),
// or pick from `suggestions` ([{ email, name }]).
export default function EmailsInput({ value, onChange, suggestions = [], invalid, placeholder = 'name@example.com' }) {
  const listId = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const add = (raw) => {
    const parts = raw
      .split(/[\s,;]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (!parts.length) return true;
    const bad = parts.filter((p) => !EMAIL.test(p));
    const good = parts.filter((p) => EMAIL.test(p) && !value.includes(p));
    if (good.length) onChange([...value, ...new Set(good)]);
    setError(bad.length ? `Not an email address: ${bad.join(', ')}` : '');
    setText(bad.join(' '));
    return !bad.length;
  };

  const onKeyDown = (e) => {
    if (['Enter', ',', ';', ' '].includes(e.key)) {
      if (!text.trim()) {
        if (e.key === 'Enter') e.preventDefault();
        return;
      }
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const remaining = suggestions.filter((s) => !value.includes(s.email));

  return (
    <div className="a-emails-wrap">
      <div className={`a-emails ${invalid || error ? 'has-error' : ''}`}>
        {value.map((email) => (
          <span key={email} className="a-emails__chip">
            {email}
            <button type="button" onClick={() => onChange(value.filter((e) => e !== email))} aria-label={`Remove ${email}`}>
              <X size={13} />
            </button>
          </span>
        ))}
        <input
          type="email"
          list={remaining.length ? listId : undefined}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            // Picking a suggestion fills the whole address at once.
            if (remaining.some((s) => s.email === v)) {
              onChange([...value, v]);
              setText('');
              setError('');
            } else {
              setText(v);
              if (error) setError('');
            }
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && add(text)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text');
            if (/[\s,;]/.test(pasted.trim())) {
              e.preventDefault();
              add(`${text} ${pasted}`);
            }
          }}
          placeholder={value.length ? 'Add another…' : placeholder}
          aria-label="Customer emails"
        />
        {remaining.length ? (
          <datalist id={listId}>
            {remaining.map((s) => (
              <option key={s.email} value={s.email}>
                {s.name}
              </option>
            ))}
          </datalist>
        ) : null}
      </div>
      {error ? <span className="a-field__error">{error}</span> : null}
    </div>
  );
}
