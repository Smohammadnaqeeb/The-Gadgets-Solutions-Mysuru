import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms/auth-forms";
import { Notice } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { safeRedirectPath } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const [{ next }, settings] = await Promise.all([searchParams, getBusinessSettings()]);
  return (
    <>
      <h1 className="type-machined text-h2 text-white">Create an account</h1>
      <p className="mt-2 text-titanium-400">Optional: you can book any repair as a guest.</p>
      <div className="mt-8">
        {settings.features.customerAccountsEnabled ? (
          <RegisterForm next={safeRedirectPath(next, "/account")} />
        ) : (
          <Notice>Customer accounts aren&apos;t open yet. You can still book and track repairs without one.</Notice>
        )}
      </div>
    </>
  );
}
