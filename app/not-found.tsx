import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <span className="font-display text-5xl font-semibold text-signal/40">404</span>
        <h1 className="mt-3 font-display text-xl font-semibold">Nothing at this address</h1>
        <p className="mt-2 text-sm text-muted">The conversation or page you were looking for is not here. It may have been deleted or moved.</p>
        <Link href="/chats" className="mt-6 inline-block rounded-xl bg-signal px-5 py-2.5 text-sm font-semibold text-white hover:bg-signal-deep">Go to chats</Link>
      </div>
    </main>
  );
}
