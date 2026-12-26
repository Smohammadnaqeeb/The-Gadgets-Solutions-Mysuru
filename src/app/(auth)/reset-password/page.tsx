import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/forms/auth-forms";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage() {
  // The recovery link signs the user in via /auth/confirm first.
  if (!(await getSessionUser())) redirect("/forgot-password");
  return (
    <>
      <h1 className="type-machined text-h2 text-white">Choose a new password</h1>
      <div className="mt-8">
        <ResetPasswordForm />
      </div>
    </>
  );
}
