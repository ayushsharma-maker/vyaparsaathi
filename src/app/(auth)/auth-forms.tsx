"use client";
import { keepValues } from "@/lib/forms";
import Link from "next/link";
import { useActionState, useTransition } from "react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { demoLogin, login, signup, type AuthState } from "./actions";

function Msg({ state }: { state: AuthState }) {
  if (!state) return null;
  if (state.error) return <p className="rounded-xl bg-rose-soft px-3.5 py-2.5 text-[14px] font-medium text-rose">{state.error}</p>;
  if (state.info) return <p className="rounded-xl bg-mint-soft px-3.5 py-2.5 text-[14px] font-medium text-mint">{state.info}</p>;
  return null;
}

function DemoButton() {
  const [pending, start] = useTransition();
  const [state, run] = useActionState(async () => demoLogin(), undefined);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => run())}
        className="group flex w-full items-center gap-3 rounded-2xl bg-orange-soft p-3.5 text-left ring-1 ring-[#ffd9c7] transition hover:ring-orange"
      >
        <span className="grid size-10 place-items-center rounded-xl bg-orange text-white">{pending ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}</span>
        <span className="flex-1">
          <span className="block text-[14px] font-bold">Try the live demo</span>
          <span className="block text-[12px] text-muted">Sample distributor in Jaipur with real-looking data</span>
        </span>
        <ArrowRight className="size-4 text-orange transition group-hover:translate-x-0.5" />
      </button>
      <Msg state={state} />
    </div>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-[15px] text-muted">Sign in to your business account.</p>
      <div className="mt-7">
        <DemoButton />
      </div>
      <div className="my-6 flex items-center gap-3 text-[12px] font-semibold text-faint">
        <span className="h-px flex-1 bg-line-strong" /> OR SIGN IN <span className="h-px flex-1 bg-line-strong" />
      </div>
      <form onSubmit={keepValues(action)} className="space-y-4">
        <label className="block">
          <span className="label">Email</span>
          <input name="email" type="email" autoComplete="email" required className="field" placeholder="you@business.in" />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input name="password" type="password" autoComplete="current-password" required className="field" placeholder="••••••••" />
        </label>
        <Msg state={state} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />} Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-[14px] text-muted">
        New to VyaparSaathi?{" "}
        <Link href="/signup" className="font-semibold text-brand-600 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-tight">Create your account</h1>
      <p className="mt-1 text-[15px] text-muted">Free to start. Set up your business in 2 minutes.</p>
      <form onSubmit={keepValues(action)} className="mt-7 space-y-4">
        <label className="block">
          <span className="label">Your name</span>
          <input name="full_name" required className="field" placeholder="Vikas Agarwal" autoComplete="name" />
        </label>
        <label className="block">
          <span className="label">Email</span>
          <input name="email" type="email" required className="field" placeholder="you@business.in" autoComplete="email" />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input name="password" type="password" minLength={8} required className="field" placeholder="At least 8 characters" autoComplete="new-password" />
        </label>
        <Msg state={state} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />} Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-[14px] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
