import React from 'react';
import { cn } from './cn';

/** The shared field-control styling (border + focus ring), exported for the rare
 *  bespoke control. Prefer <Input> / <Textarea>. */
export const fieldControl =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:bg-card focus:border-accent focus:ring-4 focus:ring-accent/15';

const labelClass = 'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle';

type FieldExtras = {
  id: string;
  label?: React.ReactNode;
  /** Optional node rendered on the label row's right (e.g. a "Forgot?" link). */
  labelAction?: React.ReactNode;
  error?: string | null;
};

const Label: React.FC<{ id: string; label?: React.ReactNode; labelAction?: React.ReactNode }> = ({
  id,
  label,
  labelAction,
}) => {
  if (!label) return null;
  return (
    <div className="flex items-baseline justify-between">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {labelAction}
    </div>
  );
};

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & FieldExtras;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, labelAction, error, className, ...rest }, ref) => (
    <div>
      <Label id={id} label={label} labelAction={labelAction} />
      <input
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        className={cn(label && 'mt-1.5', fieldControl, error && 'border-red-400 focus:ring-red-500/25', className)}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  ),
);
Input.displayName = 'Input';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & FieldExtras;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ id, label, labelAction, error, className, ...rest }, ref) => (
    <div>
      <Label id={id} label={label} labelAction={labelAction} />
      <textarea
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        className={cn(label && 'mt-1.5', fieldControl, 'resize-y', error && 'border-red-400 focus:ring-red-500/25', className)}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  ),
);
Textarea.displayName = 'Textarea';
