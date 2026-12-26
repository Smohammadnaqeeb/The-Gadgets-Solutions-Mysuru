import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { AdminNav } from "@/components/dashboard/admin-nav";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Dashboard" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side gate. Every page/action below re-checks too, and RLS enforces data access.
  const user = await requireStaff("/admin");
  const role = user.role as "admin" | "technician";
  return (
    <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-10">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:h-fit">
        <div className="mb-4 hidden lg:block">
          <p className="truncate text-sm text-white">{user.fullName ?? user.email}</p>
          <Badge tone={role === "admin" ? "electric" : "neutral"} className="mt-1.5 capitalize">
            {role}
          </Badge>
        </div>
        <AdminNav role={role} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
