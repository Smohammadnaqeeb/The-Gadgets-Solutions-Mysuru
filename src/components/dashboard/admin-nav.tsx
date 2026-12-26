"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarClock,
  Wrench,
  Smartphone,
  ListChecks,
  Boxes,
  Users,
  MessageSquareText,
  Image as ImageIcon,
  BarChart3,
  Settings,
  UserCog,
  Inbox,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, staff: true },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarClock, staff: false },
  { href: "/admin/repairs", label: "Repairs", icon: Wrench, staff: true },
  { href: "/admin/catalog", label: "Phones", icon: Smartphone, staff: false },
  { href: "/admin/services", label: "Services & prices", icon: ListChecks, staff: false },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, staff: true },
  { href: "/admin/customers", label: "Customers", icon: Users, staff: false },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, staff: false },
  { href: "/admin/content", label: "Reviews & FAQs", icon: MessageSquareText, staff: false },
  { href: "/admin/gallery", label: "Gallery", icon: ImageIcon, staff: false },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, staff: false },
  { href: "/admin/team", label: "Team", icon: UserCog, staff: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, staff: false },
];

export function AdminNav({ role }: { role: "admin" | "technician" }) {
  const pathname = usePathname();
  const items = ITEMS.filter((i) => role === "admin" || i.staff);
  return (
    <nav aria-label="Dashboard">
      <ul className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                  active ? "bg-graphite-850 text-white" : "text-titanium-400 hover:bg-graphite-900 hover:text-white",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
