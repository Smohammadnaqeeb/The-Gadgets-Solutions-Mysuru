import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { setEnquiryStatus } from "@/app/admin/manage-actions";
import { AdminHeader } from "@/components/dashboard/ui";
import { ActionButton } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Enquiries" };

export default async function EnquiriesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("contact_enquiries").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <AdminHeader title="Enquiries" description="Messages from the contact form." />
      {data?.length ? (
        <ul className="space-y-3">
          {data.map((e) => (
            <li key={e.id} className="rounded-xl border border-graphite-800 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium text-white">{e.name} {e.subject && <span className="font-normal text-titanium-400">· {e.subject}</span>}</p>
                <span className="flex items-center gap-2 text-sm text-titanium-500">{formatDateTime(e.created_at)} <Badge tone={e.status === "new" ? "warning" : e.status === "closed" ? "neutral" : "electric"}>{e.status.replace("_", " ")}</Badge></span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-titanium-200">{e.message}</p>
              <p className="mt-3 text-sm">
                {e.phone && <a href={`tel:${e.phone}`} className="mr-4 text-electric-400 hover:underline">{formatPhone(e.phone)}</a>}
                {e.email && <a href={`mailto:${e.email}`} className="text-electric-400 hover:underline">{e.email}</a>}
              </p>
              <div className="mt-3 flex gap-2">
                {e.status !== "responded" && <ActionButton size="sm" variant="outline" action={setEnquiryStatus.bind(null, e.id, "responded")}>Mark responded</ActionButton>}
                {e.status !== "closed" && <ActionButton size="sm" variant="ghost" action={setEnquiryStatus.bind(null, e.id, "closed")}>Close</ActionButton>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No enquiries yet" />
      )}
    </>
  );
}
