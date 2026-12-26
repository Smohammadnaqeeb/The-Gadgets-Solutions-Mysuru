import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container-page py-28">
      <p className="type-machined tabular text-7xl text-graphite-700">404</p>
      <h1 className="type-wide mt-6 text-h2 font-semibold text-white">This page doesn&apos;t exist</h1>
      <p className="mt-3 max-w-lg text-titanium-400">The link may be old or mistyped. Try one of these instead.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/services">Repairs</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/track">Track a repair</Link>
        </Button>
      </div>
    </div>
  );
}
