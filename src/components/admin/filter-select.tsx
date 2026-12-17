"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Option } from "./form-field";

const ALL = "__all__";

/** A toolbar dropdown: "" means no filter. */
export function FilterSelect(props: {
  label: string;
  allLabel: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const items = [{ value: ALL, label: props.allLabel }, ...props.options];
  return (
    <Select items={items} value={props.value || ALL} onValueChange={(v) => props.onChange(!v || v === ALL ? "" : v)}>
      <SelectTrigger className={props.className ?? "w-full sm:w-52"} aria-label={props.label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
