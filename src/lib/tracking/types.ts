/** Customer-safe tracking payload returned by public.track_repair(). */
export type RepairStatus =
  | "booking_confirmed"
  | "device_received"
  | "diagnosis_in_progress"
  | "diagnosis_completed"
  | "quotation_sent"
  | "awaiting_approval"
  | "repair_in_progress"
  | "quality_testing"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled";

export const REPAIR_STAGES: { status: Exclude<RepairStatus, "cancelled">; label: string; description: string }[] = [
  { status: "booking_confirmed", label: "Booking confirmed", description: "Your booking has been confirmed by the shop." },
  { status: "device_received", label: "Device received", description: "Your phone has been checked in at the workshop." },
  { status: "diagnosis_in_progress", label: "Diagnosis in progress", description: "A technician is examining the phone." },
  { status: "diagnosis_completed", label: "Diagnosis completed", description: "The fault has been identified." },
  { status: "quotation_sent", label: "Quotation sent", description: "Your quotation is ready to review." },
  { status: "awaiting_approval", label: "Waiting for your approval", description: "Work starts once you approve the quotation." },
  { status: "repair_in_progress", label: "Repair in progress", description: "Your phone is being repaired." },
  { status: "quality_testing", label: "Quality testing", description: "The repair is being tested." },
  { status: "ready_for_pickup", label: "Ready for pickup", description: "Your phone is ready to collect." },
  { status: "delivered", label: "Delivered", description: "Your phone has been handed back." },
];

export type TrackingRepair = {
  kind: "repair";
  reference: string;
  device: string | null;
  service: string | null;
  status: RepairStatus;
  payment_status: "unpaid" | "partially_paid" | "paid" | "refunded";
  expected_completion_date: string | null;
  last_updated: string;
  history: { status: RepairStatus; at: string; note: string | null }[];
  notes: { body: string; at: string }[];
  diagnosis_summary: string | null;
  quotation: {
    number: string;
    status: "sent" | "approved" | "rejected" | "expired";
    total_paise: number;
    valid_until: string | null;
    items: { description: string; quantity: number; line_total_paise: number }[];
  } | null;
  warranty: { reference: string; status: string; start_date: string; end_date: string; coverage: string; terms: string } | null;
};

export type TrackingBooking = {
  kind: "booking";
  reference: string;
  device: string | null;
  service: string | null;
  booking_status: "pending" | "confirmed" | "converted" | "cancelled" | "no_show";
  preferred_date: string;
  preferred_slot: string;
  service_method: "in_store" | "pickup";
  last_updated: string;
};

export type TrackingResult = TrackingRepair | TrackingBooking;
