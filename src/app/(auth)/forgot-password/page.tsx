import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="type-machined text-h2 text-white">Reset your password</h1>
      <p className="mt-2 text-titanium-400">We&apos;ll email you a link to choose a new password.</p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
    </>
  );
}
