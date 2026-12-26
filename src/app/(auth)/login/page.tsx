import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/auth-forms";
import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const user = await getSessionUser();
  if (user) redirect(safeRedirectPath(next, user.role === "customer" ? "/account" : "/admin"));
  return (
    <>
      <h1 className="type-machined text-h2 text-white">Sign in</h1>
      <p className="mt-2 text-titanium-400">See your bookings, quotations, invoices and warranties.</p>
      <div className="mt-8">
        <LoginForm next={safeRedirectPath(next, "/account")} />
      </div>
    </>
  );
}
