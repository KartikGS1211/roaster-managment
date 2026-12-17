"use client";

// A form built from FieldDefs: checks values with the Zod schema in the browser, then calls the
// server action (which validates again) and reports the result with a toast.

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/admin/mutate";
import { FormField, type FieldDef, type Values } from "./form-field";

type Props = {
  fields: FieldDef[];
  schema: z.ZodType;
  initialValues: Values;
  submitLabel: string;
  onSubmit: (values: Values) => Promise<ActionResult>;
  onSuccess?: () => void;
  onCancel?: () => void;
};

export function EntityForm({ fields, schema, initialValues, submitLabel, onSubmit, onSuccess, onCancel }: Props) {
  const [values, setValues] = useState<Values>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const visible = fields.filter((f) => !f.hidden?.(values));

  function setValue(name: string, value: unknown) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const found: Record<string, string> = {};
      for (const issue of parsed.error.issues) found[String(issue.path[0] ?? "form")] ??= issue.message;
      setErrors(found);
      return;
    }
    startTransition(async () => {
      const result = await onSubmit(values);
      if (result.ok) {
        toast.success(result.message);
        if (result.warning) toast.warning(result.warning, { duration: 12_000 });
        onSuccess?.();
      } else {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        toast.error(result.message);
      }
    });
  }

  // Errors for fields that aren't shown (or for the whole form) still need to be visible.
  const shown = new Set(visible.map((f) => f.name));
  const other = Object.entries(errors).filter(([name]) => !shown.has(name));

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-2">
      {visible.map((field) => (
        <div key={field.name} className="min-w-0">
          <FormField field={field} value={values[field.name]} error={errors[field.name]} onChange={(v) => setValue(field.name, v)} />
        </div>
      ))}
      {other.length > 0 && (
        <ul className="space-y-1 text-xs text-destructive md:col-span-2">
          {other.map(([name, message]) => (
            <li key={name}>{message}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end md:col-span-2">
        {onCancel && (
          <Button className="min-h-10 sm:min-h-0" type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button className="min-h-10 sm:min-h-0" type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
