"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LockIcon } from "@/components/Icons";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    identifier: "",
    password: "",
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload =
        mode === "register"
          ? { name: form.name, email: form.email, phone: form.phone, password: form.password }
          : { identifier: form.identifier, password: form.password };
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      router.push("/chats");
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-signal focus:ring-2 focus:ring-signal/15";

  return (
    <div className="w-full max-w-[420px]">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-signal text-white">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
            <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.6A2.5 2.5 0 0 1 4 13.5v-7Z" fill="currentColor" opacity="0.9" />
            <path d="M8 9.5h8M8 12.5h5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </span>
        <div>
          <p className="font-display text-xl font-semibold tracking-tight">Relay</p>
          <p className="text-xs text-muted">Conversations, kept simple.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(20,50,40,0.4)] sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          {mode === "login"
            ? "Sign in to pick up where you left off."
            : "A few details and you're ready to talk."}
        </p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label htmlFor="name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                  Display name
                </label>
                <input
                  id="name"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Maya Chen"
                  className={field}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com"
                    className={field}
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                    Phone
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    minLength={7}
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+15550123456"
                    className={field}
                  />
                </div>
              </div>
            </>
          )}

          {mode === "login" && (
            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                Email or phone
              </label>
              <input
                id="identifier"
                required
                autoComplete="username"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                placeholder="maya@relay.test"
                className={field}
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="At least 8 characters"
              className={field}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-signal px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-signal-deep disabled:cursor-wait disabled:opacity-60"
          >
            <LockIcon className="h-4 w-4" />
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {mode === "login" ? "New to Relay?" : "Already have an account?"}{" "}
          <Link
            href={mode === "login" ? "/register" : "/login"}
            className="font-semibold text-signal hover:underline"
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </Link>
        </p>
      </div>

      <p className="mt-5 text-center text-xs text-muted">
        Reference implementation · demo accounts use password <code className="rounded bg-white px-1 py-0.5">password123</code>
      </p>
    </div>
  );
}
