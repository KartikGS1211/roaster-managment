import { Badge } from "@/components/ui/badge";

/** Makes single-resource and unstaffed processes obvious. */
export function StaffingBadge({ count }: { count: number }) {
  if (count === 0) return <Badge variant="destructive">Nobody assigned</Badge>;
  if (count === 1) return <Badge variant="secondary">Sole resource</Badge>;
  return null;
}
