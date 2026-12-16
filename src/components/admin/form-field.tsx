"use client";

// One form control (label + input + hint + error), described by a FieldDef.

import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WEEKDAY_SHORT } from "./labels";

export type Values = Record<string, unknown>;
export type Option = { value: string; label: string };

type Base = {
  name: string;
  label: string;
  hint?: string;
  /** Hide the field depending on the other values (e.g. weekday vs date rule). */
  hidden?: (values: Values) => boolean;
};

export type FieldDef = Base &
  (
    | { type: "text" | "textarea"; placeholder?: string }
    | { type: "number"; min?: number; max?: number }
    | { type: "date" }
    | { type: "select"; options: Option[]; placeholder?: string; emptyLabel?: string }
    | { type: "checkbox" }
    | { type: "weekdays" }
  );

const NONE = "__none__";

type Props = { field: FieldDef; value: unknown; error?: string; onChange: (value: unknown) => void };

export function FormField({ field, value, error, onChange }: Props) {
  const id = `field-${field.name}`;
  const invalid = error ? true : undefined;

  if (field.type === "checkbox") {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Checkbox id={id} checked={value === true} onCheckedChange={(c) => onChange(c === true)} aria-invalid={invalid} />
          <Label htmlFor={id}>{field.label}</Label>
        </div>
        <Extra hint={field.hint} error={error} />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{field.label}</Label>
      {renderControl(field, id, value, onChange, invalid)}
      <Extra hint={field.hint} error={error} />
    </div>
  );
}

function renderControl(field: FieldDef, id: string, value: unknown, onChange: (v: unknown) => void, invalid?: boolean) {
  switch (field.type) {
    case "text":
    case "date":
      return (
        <Input
          id={id}
          type={field.type}
          value={typeof value === "string" ? value : ""}
          placeholder={field.type === "text" ? field.placeholder : undefined}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
        />
      );
    case "textarea":
      return (
        <textarea
          id={id}
          rows={3}
          value={typeof value === "string" ? value : ""}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        />
      );
    case "number":
      return (
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={field.min}
          max={field.max}
          value={typeof value === "number" && !Number.isNaN(value) ? String(value) : ""}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          aria-invalid={invalid}
        />
      );
    case "select": {
      const options = field.emptyLabel ? [{ value: NONE, label: field.emptyLabel }, ...field.options] : field.options;
      const current = typeof value === "string" && value !== "" ? value : field.emptyLabel ? NONE : null;
      return (
        <Select
          items={options}
          value={current}
          onValueChange={(v) => onChange(v === NONE || v == null ? "" : v)}
        >
          <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
            <SelectValue placeholder={field.placeholder ?? "Choose…"} />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }
    case "weekdays": {
      const days = Array.isArray(value) ? (value as number[]) : [];
      return (
        <div id={id} className="flex flex-wrap gap-1" role="group" aria-label={field.label}>
          {WEEKDAY_SHORT.map((name, day) => {
            const on = days.includes(day);
            return (
              <Button
                key={name}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                onClick={() => onChange(on ? days.filter((d) => d !== day) : [...days, day].sort())}
              >
                {name}
              </Button>
            );
          })}
        </div>
      );
    }
  }
}

function Extra({ hint, error }: { hint?: string; error?: string }) {
  if (!hint && !error) return null;
  return <p className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>{error ?? hint}</p>;
}
