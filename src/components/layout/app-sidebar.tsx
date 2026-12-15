import { Suspense } from "react";
import { SidebarNav } from "./sidebar-nav";

export function AppSidebar() {
  return (
    <aside className="flex w-56 shrink-0 flex-col gap-6 border-r bg-muted/30 p-4">
      <div className="px-3 text-lg font-semibold tracking-tight">Smart Roster</div>
      {/* usePathname can suspend on dynamic routes when cacheComponents is on. */}
      <Suspense fallback={null}>
        <SidebarNav />
      </Suspense>
    </aside>
  );
}
