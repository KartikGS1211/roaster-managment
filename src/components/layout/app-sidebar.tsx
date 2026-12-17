"use client";

import { Menu } from "lucide-react";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarNav } from "./sidebar-nav";

export function AppSidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
    <aside className="hidden w-56 shrink-0 flex-col gap-6 border-r bg-muted/30 p-4 lg:flex">
      <div className="px-3 text-lg font-semibold tracking-tight">Smart Roster</div>
      {/* usePathname can suspend on dynamic routes when cacheComponents is on. */}
      <Suspense fallback={null}>
        <SidebarNav />
      </Suspense>
    </aside>
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur lg:hidden">
      <span className="font-semibold tracking-tight">Smart Roster</span>
      <Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label="Open navigation menu" onClick={() => setOpen(true)}>
        <Menu />
      </Button>
    </header>
    <div className="h-10 shrink-0 lg:hidden" aria-hidden="true" />
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="data-[side=left]:w-[85vw] data-[side=left]:max-w-sm p-0" showCloseButton>
        <SheetHeader className="border-b"><SheetTitle>Smart Roster</SheetTitle></SheetHeader>
        <div className="p-4"><Suspense fallback={null}><SidebarNav onNavigate={() => setOpen(false)} /></Suspense></div>
      </SheetContent>
    </Sheet>
    </>
  );
}
