"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import {
  ChartIcon,
  ChatIcon,
  ContactsIcon,
  LogoutIcon,
  SearchIcon,
  SettingsIcon,
  StoriesIcon,
} from "@/components/Icons";

const links = [
  { href: "/chats", label: "Chats", Icon: ChatIcon },
  { href: "/contacts", label: "Contacts", Icon: ContactsIcon },
  { href: "/stories", label: "Stories", Icon: StoriesIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/reports", label: "Reports", Icon: ChartIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

export function AppShell({
  user,
  children,
}: {
  user: { name: string; color: string };
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  async function logout() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-1">
      <aside className="hidden w-[228px] shrink-0 flex-col border-r border-line bg-[#fbfaf7] px-4 py-5 lg:flex">
        <Link href="/chats" className="mb-8 flex items-center gap-2.5 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.6A2.5 2.5 0 0 1 4 13.5v-7Z" fill="currentColor" />
              <path d="M8 9.5h8M8 12.5h5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </span>
          <span className="font-display text-lg font-semibold tracking-tight">Relay</span>
        </Link>

        <nav aria-label="Main navigation" className="space-y-1">
          {links.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-signal-soft text-signal-deep"
                    : "text-muted hover:bg-white hover:text-ink"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-line bg-white p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={user.name} color={user.color} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="text-[11px] text-muted">Signed in</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            disabled={signingOut}
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted hover:bg-paper hover:text-ink disabled:opacity-50"
          >
            <LogoutIcon className="h-4 w-4" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
          <Link href="/chats" className="font-display text-lg font-semibold">Relay</Link>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="rounded-lg p-2 text-muted hover:bg-paper"
          >
            <LogoutIcon className="h-5 w-5" />
          </button>
        </header>
        <main className="min-h-0 flex-1">{children}</main>
        <nav
          aria-label="Mobile navigation"
          className="flex items-center justify-around border-t border-line bg-white px-2 py-1.5 lg:hidden"
        >
          {links.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-12 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] ${
                  active ? "text-signal" : "text-muted"
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
