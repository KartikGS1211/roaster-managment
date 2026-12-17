"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Option = { value: string; label: string };

/** Chooses the pod / brand / process / employee a view shows, by updating ?param= in the URL. */
export function SubjectPicker({ param, label, options, value }: { param: string; label: string; options: Option[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="text-sm font-medium">{label}</span>
      <Select
        items={options}
        value={value}
        onValueChange={(v) => v && startTransition(() => router.replace(`${pathname}?${param}=${encodeURIComponent(v)}`, { scroll: false }))}
      >
        <SelectTrigger className="w-full sm:w-72" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {pending && <span className="text-xs text-muted-foreground">Loading…</span>}
    </div>
  );
}
