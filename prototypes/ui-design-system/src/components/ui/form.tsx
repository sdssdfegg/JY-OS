/** JY-OS form controls: Input, Textarea, Checkbox, Switch, Select.
 *  R1-02: programmatic label/description association, visible checkbox focus, AA-safe text tokens. */
import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';

const fieldBase = 'w-full rounded-jy-md border bg-jy-surface text-jy-text placeholder:text-jy-text-muted transition-[border-color,box-shadow] duration-[120ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring disabled:opacity-50 disabled:bg-jy-surface-2';

export function Input({ error, className = '', ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return <input {...rest} aria-invalid={error || undefined} className={`${fieldBase} h-8 px-2.5 text-sm ${error ? 'border-jy-danger' : 'border-jy-border hover:border-jy-border-strong'} ${className}`} />;
}

export function Textarea({ error, className = '', ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return <textarea {...rest} aria-invalid={error || undefined} className={`${fieldBase} min-h-20 px-2.5 py-2 text-sm resize-y ${error ? 'border-jy-danger' : 'border-jy-border hover:border-jy-border-strong'} ${className}`} />;
}

/**
 * Field: visible label + control + hint/error, all programmatically associated.
 * Injects `id` and `aria-describedby` into the single child control via cloneElement.
 */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactElement }) {
  const id = React.useId();
  const labelId = `${id}-label`, descId = `${id}-desc`;
  const describedBy = error || hint ? descId : undefined;
  const controlId = (children.props as { id?: string }).id ?? id;
  const control = React.cloneElement(children, {
    id: controlId,
    'aria-labelledby': labelId,
    'aria-describedby': describedBy
  } as Partial<React.InputHTMLAttributes<HTMLInputElement>>);
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label id={labelId} htmlFor={controlId} className="text-jy-text-secondary font-medium cursor-pointer">{label}</label>
      {control}
      {error ? <span id={descId} className="text-jy-danger-text text-xs">{error}</span>
        : hint ? <span id={descId} className="text-jy-text-muted text-xs">{hint}</span> : null}
    </div>
  );
}

/**
 * Checkbox: native input remains for a11y (sr-only); the VISUAL box is a sibling and
 * uses `peer`/`peer-focus-visible` so keyboard focus is clearly visible. Label wraps all
 * so clicking text toggles; SR reads name/checked/disabled from the native input.
 */
export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className={`inline-flex items-center gap-2 text-sm ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}
        className="peer sr-only" />
      <span aria-hidden className={`size-4 inline-flex items-center justify-center rounded-jy-sm border transition-[box-shadow] peer-focus-visible:ring-2 peer-focus-visible:ring-jy-focus-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-jy-bg ${checked ? 'bg-jy-brand border-jy-brand text-jy-text-on-brand' : 'bg-jy-surface border-jy-border-strong'}`}>
        {checked ? <Check size={12} /> : null}
      </span>
      <span className="text-jy-text">{label}</span>
    </label>
  );
}

/** Switch: native button role=switch with an explicit accessible name and visible focus ring. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const id = React.useId();
  return (
    <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} disabled={disabled} onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring rounded-jy-sm">
      <span aria-hidden className={`relative h-5 w-9 rounded-jy-pill border transition-colors duration-[120ms] ${checked ? 'bg-jy-brand border-jy-brand' : 'bg-jy-surface-3 border-jy-border-strong'}`}>
        <span className={`absolute top-0.5 size-3.5 rounded-full bg-jy-surface shadow-jy-1 transition-[left] duration-[120ms] ${checked ? 'left-jy-switch-on' : 'left-0.5'}`} />
      </span>
      <span id={`${id}-label`} className="text-jy-text">{label}</span>
    </button>
  );
}

export interface SelectOption { value: string; label: string }
/**
 * SelectField: visible label programmatically associated to the Trigger via aria-labelledby.
 * hint/error (if provided) are associated via aria-describedby — fully supported here,
 * not deferred to the future.
 */
export function SelectField({ value, onChange, options, label, hint, error }: {
  value: string; onChange: (v: string) => void; options: SelectOption[]; label: string; hint?: string; error?: string;
}) {
  const id = React.useId();
  const labelId = `${id}-label`, descId = `${id}-desc`;
  const describedBy = error || hint ? descId : undefined;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span id={labelId} className="text-jy-text-secondary font-medium">{label}</span>
      <BaseSelect.Root value={value} onValueChange={(v) => { if (v !== null) onChange(v); }}>
        <BaseSelect.Trigger aria-labelledby={labelId} aria-describedby={describedBy} aria-invalid={error ? true : undefined}
          className="h-8 w-full inline-flex items-center justify-between rounded-jy-md border border-jy-border bg-jy-surface px-2.5 text-sm text-jy-text hover:border-jy-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring data-[popup-open]:border-jy-brand">
          <BaseSelect.Value />
          <ChevronDown size={14} className="text-jy-text-muted" aria-hidden />
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner className="z-jy-dropdown outline-none" sideOffset={4}>
            <BaseSelect.Popup className="min-w-[var(--anchor-width)] rounded-jy-md border border-jy-border bg-jy-surface p-1 shadow-jy-2 outline-none">
              <BaseSelect.List>
                {options.map(o => (
                  <BaseSelect.Item key={o.value} value={o.value} className="cursor-pointer rounded-jy-sm px-2 py-1.5 text-sm text-jy-text outline-none data-[highlighted]:bg-jy-surface-2 data-[selected]:text-jy-brand-strong">
                    <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                    <BaseSelect.ItemIndicator><Check size={14} /></BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {error ? <span id={descId} className="text-jy-danger-text text-xs">{error}</span>
        : hint ? <span id={descId} className="text-jy-text-muted text-xs">{hint}</span> : null}
    </div>
  );
}
