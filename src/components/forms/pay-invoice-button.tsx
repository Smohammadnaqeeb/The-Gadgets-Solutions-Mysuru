"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/** Opens Razorpay Checkout for an invoice. The checkout script loads only on click. */
export function PayInvoiceButton({ invoiceId, label = "Pay online" }: { invoiceId: string; label?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const pay = async () => {
    setPending(true);
    try {
      const res = await fetch("/api/payments/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoiceId }) });
      const order = await res.json();
      if (!res.ok) {
        toast.error(order.error ?? "Couldn't start payment.");
        return;
      }
      if (!(await loadCheckout()) || !window.Razorpay) {
        toast.error("Couldn't load the payment window. Check your connection.");
        return;
      }
      const rzp = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.name,
        description: order.description,
        theme: { color: "#2f7dff" },
        handler: async (response: Record<string, string>) => {
          const v = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(response) });
          if (v.ok) {
            toast.success("Payment received. Thank you!");
            router.refresh();
          } else toast.error((await v.json()).error ?? "Payment couldn't be verified.");
        },
      });
      rzp.on("payment.failed", () => toast.error("Payment failed. No money was taken, or it will be refunded by your bank."));
      rzp.open();
    } finally {
      setPending(false);
    }
  };

  return (
    <Button size="sm" variant="accent" onClick={pay} disabled={pending}>
      {pending && <Loader2 className="animate-spin" />} {label}
    </Button>
  );
}
