"use client";

import { useFormAction } from "@/hooks/use-form-action";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { requestPasswordReset, signIn, signUp, updatePassword, type AuthState } from "@/app/(auth)/actions";

function Status({ state }: { state: AuthState }) {
  if (!state?.message) return null;
  return state.ok ? (
    <p role="status" className="rounded-lg border border-success/30 bg-success/[0.06] p-4 text-sm text-titanium-200">
      {state.message}
    </p>
  ) : (
    <Notice tone="warning">{state.message}</Notice>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending && <Loader2 className="animate-spin" />} {children}
    </Button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useFormAction(signIn, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? "/account"} />
      <Field id="email" label="Email" error={fe.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field id="password" label="Password" error={fe.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Status state={state} />
      <Submit pending={pending}>Sign in</Submit>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-titanium-400 hover:text-white">
          Forgot password?
        </Link>
        <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-electric-400 hover:underline">
          Create an account
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useFormAction(signUp, null);
  const fe = state?.fieldErrors ?? {};
  if (state?.ok) return <Status state={state} />;
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? "/account"} />
      <Field id="fullName" label="Your name" error={fe.fullName}>
        <Input name="fullName" autoComplete="name" required />
      </Field>
      <Field id="email" label="Email" error={fe.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field id="phone" label="Mobile number" optional hint="Helps the shop match your repairs." error={fe.phone}>
        <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" />
      </Field>
      <Field id="password" label="Password" hint="At least 8 characters." error={fe.password}>
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Status state={state} />
      <Submit pending={pending}>Create account</Submit>
      <p className="text-center text-sm text-titanium-400">
        Already have an account?{" "}
        <Link href="/login" className="text-electric-400 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, onSubmit, pending] = useFormAction(requestPasswordReset, null);
  const fe = state?.fieldErrors ?? {};
  if (state?.ok) return <Status state={state} />;
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field id="email" label="Email" error={fe.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Status state={state} />
      <Submit pending={pending}>Send reset link</Submit>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, onSubmit, pending] = useFormAction(updatePassword, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field id="password" label="New password" hint="At least 8 characters." error={fe.password}>
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Field id="confirm" label="Confirm new password" error={fe.confirm}>
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Status state={state} />
      <Submit pending={pending}>Update password</Submit>
    </form>
  );
}
