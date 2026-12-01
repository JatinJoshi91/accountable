import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";
import { notify } from "../components/ui/Toaster";

/** Empty text becomes null for the API. */
export const blank = (v: string) => (v.trim() === "" ? null : v.trim());

/**
 * Shows a server error next to the field it belongs to, or as a toast when it
 * belongs to no field on the form. `rename` maps API fields to form fields.
 */
export function showServerError<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: string[],
  rename: Record<string, string> = {},
) {
  if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
    let shown = false;
    for (const [apiField, message] of Object.entries(err.fieldErrors)) {
      const field = rename[apiField] ?? apiField;
      if (fields.includes(field)) {
        setError(field as Path<T>, { type: "server", message });
        shown = true;
      }
    }
    if (shown) return;
  }
  notify.error(err instanceof Error ? err.message : "Something went wrong");
}
