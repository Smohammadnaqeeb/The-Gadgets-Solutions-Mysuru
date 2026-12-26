"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { check, runStaffAction, type ActionResult } from "@/lib/admin/action";

const id = z.uuid();

export async function setBookingStatus(bookingId: string, status: "confirmed" | "cancelled" | "no_show", reason?: string): Promise<ActionResult> {
  if (!id.safeParse(bookingId).success) return { ok: false, message: "Invalid booking." };
  return runStaffAction("admin", async ({ supabase }) => {
    check(
      await supabase
        .from("bookings")
        .update({ status, cancel_reason: status === "cancelled" ? (reason?.slice(0, 500) ?? null) : null })
        .eq("id", bookingId)
        .in("status", status === "confirmed" ? ["pending"] : ["pending", "confirmed"]),
    );
    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${bookingId}`);
    return { ok: true, message: status === "confirmed" ? "Booking confirmed." : status === "cancelled" ? "Booking cancelled." : "Marked as no-show." };
  });
}

export async function convertToRepair(bookingId: string, technicianId: string | null): Promise<ActionResult<string>> {
  if (!id.safeParse(bookingId).success || (technicianId && !id.safeParse(technicianId).success)) return { ok: false, message: "Invalid input." };
  const res = await runStaffAction<string>("admin", async ({ supabase }) => {
    const { data } = check(await supabase.rpc("convert_booking_to_job", { p_booking_id: bookingId, p_technician_id: technicianId ?? undefined }));
    return { ok: true, data: data as string };
  });
  if (res.ok && res.data) redirect(`/admin/repairs/${res.data}`);
  return res;
}
