import { type InputHTMLAttributes, type TextareaHTMLAttributes, useId } from 'react';
import { IoAlertCircle } from 'react-icons/io5';

type Base = { label: string; error?: string; hint?: string; onText: (value: string) => void };
type Props = Base &
  (({ area?: false } & InputHTMLAttributes<HTMLInputElement>) | ({ area: true } & TextareaHTMLAttributes<HTMLTextAreaElement>));

export function Field({ label, error, hint, onText, ...rest }: Props) {
  const id = useId();
  const shared = { id, 'aria-invalid': !!error, 'aria-describedby': error || hint ? `${id}-note` : undefined };
  const { area, ...props } = rest;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {area ? (
        <textarea rows={4} {...(props as TextareaHTMLAttributes<HTMLTextAreaElement>)} {...shared} onChange={(e) => onText(e.target.value)} />
      ) : (
        <input {...(props as InputHTMLAttributes<HTMLInputElement>)} {...shared} onChange={(e) => onText(e.target.value)} />
      )}
      {error ? <p id={`${id}-note`} className="field-error"><IoAlertCircle aria-hidden /> {error}</p>
        : hint ? <p id={`${id}-note`} className="muted">{hint}</p> : null}
    </div>
  );
}
