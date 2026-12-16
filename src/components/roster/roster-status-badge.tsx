import { Badge } from "@/components/ui/badge";

export function RosterStatusBadge({ status }: { status: string }) {
  return status === "PUBLISHED" ? <Badge>Published</Badge> : <Badge variant="outline">Draft</Badge>;
}

/** Issue count badge: red when there are HARD issues, amber for SOFT, muted at zero. */
export function IssueCount({ count, severity }: { count: number | null; severity: "HARD" | "SOFT" }) {
  if (count === null) return <span className="text-muted-foreground">?</span>;
  if (count === 0) return <span className="text-muted-foreground">0</span>;
  return (
    <Badge variant={severity === "HARD" ? "destructive" : "secondary"} className={severity === "SOFT" ? "bg-amber-100 text-amber-800" : ""}>
      {count} {severity}
    </Badge>
  );
}
