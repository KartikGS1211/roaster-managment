import {
  CalendarDays,
  CalendarOff,
  LayoutDashboard,
  Link2,
  ListChecks,
  Network,
  SlidersHorizontal,
  Plane,
  Settings,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Roster", href: "/roster", icon: CalendarDays },
  { label: "Employees", href: "/employees", icon: Users },
  { label: "Pods", href: "/pods", icon: Network },
  { label: "Brands", href: "/brands", icon: Store },
  { label: "Processes", href: "/processes", icon: ListChecks },
  { label: "Coverage Rules", href: "/coverage-rules", icon: SlidersHorizontal },
  { label: "Assignments", href: "/assignments", icon: Link2 },
  { label: "Holidays", href: "/holidays", icon: CalendarOff },
  { label: "Leaves", href: "/leaves", icon: Plane },
  { label: "Settings", href: "/settings", icon: Settings },
];
