"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMonth } from "@/lib/dates";

type GenerateResponse = { rosterId: string; version: number; summary: { issues: { hard: number; soft: number } } };

export function GenerateRosterCard({ defaultMonth }: { defaultMonth: string }) {
  const router = useRouter();
  const [month, setMonth] = useState(defaultMonth);
  const [pending, startTransition] = useTransition();

  function generate() {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      toast.error("Pick a month first.");
      return;
    }
    startTransition(async () => {
      const res = await fetch("/api/roster/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ month }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error?.message ?? `Generation failed (HTTP ${res.status}).`);
        return;
      }
      const { rosterId, version, summary } = body as GenerateResponse;
      toast.success(`${formatMonth(month)} v${version} generated: ${summary.issues.hard} HARD, ${summary.issues.soft} SOFT issues.`);
      router.push(`/roster/${rosterId}`);
    });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Generate a roster</CardTitle>
        <CardDescription>Creates a new draft version for the month. Earlier versions are kept.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full space-y-1.5 sm:w-auto">
          <Label htmlFor="roster-month">Month</Label>
          <Input id="roster-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full sm:w-44" />
        </div>
        <Button className="min-h-10 w-full sm:w-auto" onClick={generate} disabled={pending}>
          <Sparkles /> {pending ? "Generating…" : "Generate roster"}
        </Button>
      </CardContent>
    </Card>
  );
}
