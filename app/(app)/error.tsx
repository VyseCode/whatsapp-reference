"use client";

import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fbeceb] text-[#9a3730]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 8v5m0 3h.01" strokeLinecap="round" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <h1 className="mt-5 font-display text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">This page could not be loaded right now. Try again, or head back to your chats.</p>
        {error.digest && <p className="mt-2 text-[11px] text-muted">Reference: {error.digest}</p>}
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={reset} className="rounded-xl bg-signal px-4 py-2 text-sm font-semibold text-white hover:bg-signal-deep">Try again</button>
          <Link href="/chats" className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">Back to chats</Link>
        </div>
      </div>
    </main>
  );
}
