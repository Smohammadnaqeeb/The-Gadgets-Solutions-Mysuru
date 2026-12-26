"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Sticky bottom actions on small screens. Hidden inside flows that have their own CTA. */
export function MobileCtaBar({ whatsappHref, telHref }: { whatsappHref: string | null; telHref?: string | null }) {
  const pathname = usePathname();
  if (["/booking", "/admin", "/account", "/login", "/register"].some((p) => pathname.startsWith(p))) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-graphite-700 bg-black/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl lg:hidden">
      <div className="flex gap-2">
        <Button asChild size="lg" className="flex-1">
          <Link href="/booking">Book a repair</Link>
        </Button>
        {telHref && (
          <Button asChild size="lg" variant="outline" aria-label="Call the shop">
            <a href={telHref}>
              <Phone />
              <span className="sr-only sm:not-sr-only">Call</span>
            </a>
          </Button>
        )}
        {whatsappHref ? (
          <Button asChild size="lg" variant="outline" aria-label="Chat on WhatsApp">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle />
              <span className="sr-only sm:not-sr-only">WhatsApp</span>
            </a>
          </Button>
        ) : (
          <Button size="lg" variant="outline" disabled title="WhatsApp number not yet configured" aria-label="WhatsApp (not yet available)">
            <MessageCircle />
          </Button>
        )}
      </div>
    </div>
  );
}
