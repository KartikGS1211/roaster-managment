"use client";

import { cn } from "cn";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

const TABS = [
  { label: "Company", path: "" },
  { label: "Pod", path: "/pod" },
  { label: "Brand", path: "/brand" },
  { label: "Process", path: "/process" },
  { label: "Employee", path: "/employee" },
  { label: "Versions", path: "/versions" },
];

export function RosterTabs() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const base = `/roster/${id}`;
  return (
    <nav aria-label="Roster views" className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      {TABS.map((t) => {
        const href = base + t.path;
        const active = pathname === href;
        return (
          <Link
            key={t.label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm",
              active ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
