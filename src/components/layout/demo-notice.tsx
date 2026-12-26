import Link from "next/link";

/**
 * Site-wide notice while demo/placeholder data is in use (business_settings
 * key site.demo_mode). Prevents demo prices or details being taken as real.
 * Shorter wording on small screens so it doesn't push the page down.
 */
export function DemoNotice({ nameVerified }: { nameVerified: boolean }) {
  return (
    <div className="border-b border-warning/25 bg-warning/[0.07] text-[0.8125rem] text-titanium-200">
      <p className="container-page py-2 leading-snug">
        <span className="font-medium text-warning">Preview site.</span>{" "}
        <span className="sm:hidden">
          Prices and details are demo data.{" "}
          <Link href="/contact" className="underline underline-offset-2 hover:text-white">
            Confirm with the shop
          </Link>
          .
        </span>
        <span className="hidden sm:inline">
          Prices, models and services shown are demonstration data, not the shop&apos;s confirmed information
          {nameVerified ? "" : ", and business details are awaiting verification"}. Please{" "}
          <Link href="/contact" className="underline underline-offset-2 hover:text-white">
            contact the shop
          </Link>{" "}
          to confirm anything before visiting.
        </span>
      </p>
    </div>
  );
}
