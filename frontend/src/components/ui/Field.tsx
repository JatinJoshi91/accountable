import type { ReactNode } from "react";

/** A labelled form field with its error underneath. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={htmlFor} className="text-[12px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[12px] text-raspberry-text" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg bg-tint px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent placeholder:text-muted focus:bg-white focus:ring-cerulean aria-[invalid=true]:ring-raspberry";
