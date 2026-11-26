"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ContactDTO, UserDTO } from "@/lib/types";
import { apiFetch, jsonInit, lastSeenLabel } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import { BlockIcon, ChatIcon, CloseIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/Icons";

export function ContactsView({
  initialContacts,
  initialCursor,
  initialBlocked,
}: {
  initialContacts: ContactDTO[];
  initialCursor: string | null;
  initialBlocked: UserDTO[];
}) {
  const router = useRouter();
  const [contacts, setContacts] = useState(initialContacts);
  const [cursor, setCursor] = useState(initialCursor);
  const [blocked, setBlocked] = useState(initialBlocked);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserDTO[]>([]);
  const [labelDraft, setLabelDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!query.trim()) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<{ items: UserDTO[] }>(
          `/api/users?q=${encodeURIComponent(query)}&limit=30`,
        );
        if (!cancelled) setResults(data.items.filter((user) => !contacts.some((c) => c.user.id === user.id)));
      } catch {
        if (!cancelled) setError("Could not search people.");
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, contacts]);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    const data = await apiFetch<{ items: ContactDTO[]; nextCursor: string | null }>("/api/contacts?limit=50");
    setContacts(data.items);
    setCursor(data.nextCursor);
    const blocks = await apiFetch<{ items: Array<{ user: UserDTO }> }>("/api/blocks?limit=50");
    setBlocked(blocks.items.map((item) => item.user));
  }

  async function startChat(userId: string) {
    await run(async () => {
      const chat = await apiFetch<{ id: string }>("/api/chats", jsonInit("POST", { type: "direct", userId }));
      router.push(`/chats/${chat.id}`);
    }, "Opening conversation…");
  }

  const visible = contacts.filter((contact) =>
    `${contact.user.name} ${contact.label} ${contact.user.phone}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-signal">People</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Contacts</h1>
          <p className="mt-1 text-sm text-muted">Your people, in one place. Add, label or block anyone.</p>
        </div>
        <span className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-muted">{contacts.length} contacts · {blocked.length} blocked</span>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-[#fbeceb] px-4 py-2.5 text-sm text-[#9a3730]">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-signal-soft px-4 py-2.5 text-sm text-signal-deep">{notice}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Your contacts" className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="border-b border-line p-4">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                aria-label="Find a contact or person"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  if (!event.target.value.trim()) setResults([]);
                }}
                placeholder="Find a contact or search new people"
                className="w-full rounded-xl border border-line bg-paper/50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-signal focus:bg-white"
              />
            </div>
            {query.trim() && results.length > 0 && (
              <div className="mt-3 rounded-xl border border-line bg-paper/40 p-2">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">People you can add</p>
                {results.map((user) => (
                  <div key={user.id} className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-white">
                    <Avatar name={user.name} color={user.color} size="sm" online={user.online} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{user.name}</span>
                      <span className="block truncate text-xs text-muted">{user.phone}</span>
                    </span>
                    <button type="button" disabled={busy} onClick={() => run(() => apiFetch("/api/contacts", jsonInit("POST", { userId: user.id })).then(refresh), `${user.name} added to contacts`)} className="flex items-center gap-1 rounded-lg bg-signal px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      <PlusIcon className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="divide-y divide-line/70">
            {visible.length === 0 && (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-signal-soft text-signal"><SearchIcon className="h-6 w-6" /></span>
                <p className="mt-4 font-display text-base font-semibold">No contacts found</p>
                <p className="mt-1 text-sm text-muted">Search by name or phone to find someone new.</p>
              </div>
            )}
            {visible.map((contact) => (
              <div key={contact.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                <Avatar name={contact.user.name} color={contact.user.color} size="md" online={contact.user.online} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{contact.label}</p>
                  <p className="truncate text-xs text-muted">{contact.user.phone} · {lastSeenLabel(contact.user.lastSeen)}</p>
                </div>
                <input
                  aria-label={`Label for ${contact.user.name}`}
                  value={labelDraft[contact.id] ?? contact.label}
                  onChange={(event) => setLabelDraft((current) => ({ ...current, [contact.id]: event.target.value }))}
                  className="w-28 rounded-lg border border-line px-2 py-1.5 text-xs outline-none focus:border-signal"
                />
                <button type="button" disabled={busy} onClick={() => run(() => apiFetch(`/api/contacts/${contact.id}`, jsonInit("PATCH", { label: labelDraft[contact.id] ?? contact.label })).then(refresh), "Label saved")} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-signal-soft disabled:opacity-50">Save</button>
                <button type="button" disabled={busy} onClick={() => startChat(contact.user.id)} aria-label={`Message ${contact.user.name}`} className="rounded-lg p-2 text-signal hover:bg-signal-soft"><ChatIcon className="h-4 w-4" /></button>
                <button type="button" disabled={busy} onClick={() => run(() => apiFetch("/api/blocks", jsonInit("POST", { userId: contact.user.id })).then(refresh), `${contact.user.name} blocked`)} aria-label={`Block ${contact.user.name}`} className="rounded-lg p-2 text-muted hover:bg-[#fbeceb] hover:text-[#9a3730]"><BlockIcon className="h-4 w-4" /></button>
                <button type="button" disabled={busy} onClick={() => run(() => apiFetch(`/api/contacts/${contact.id}`, { method: "DELETE" }).then(refresh), "Contact removed")} aria-label={`Remove ${contact.user.name}`} className="rounded-lg p-2 text-muted hover:bg-[#fbeceb] hover:text-[#9a3730]"><TrashIcon className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          {cursor && (
            <div className="border-t border-line p-3 text-center">
              <button type="button" onClick={() => void refresh()} className="text-xs font-semibold text-signal hover:underline">Refresh list</button>
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="font-display text-lg font-semibold">Blocked</h2>
            <p className="mt-1 text-xs text-muted">Blocked people cannot message you or see your stories.</p>
            <div className="mt-4 space-y-2">
              {blocked.length === 0 && <p className="rounded-xl bg-paper px-3 py-4 text-center text-xs text-muted">Nobody is blocked.</p>}
              {blocked.map((user) => (
                <div key={user.id} className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-2">
                  <Avatar name={user.name} color={user.color} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{user.name}</span>
                  <button type="button" disabled={busy} onClick={() => run(() => apiFetch(`/api/blocks/${user.id}`, { method: "DELETE" }).then(refresh), `${user.name} unblocked`)} aria-label={`Unblock ${user.name}`} className="rounded-lg p-1.5 text-muted hover:bg-signal-soft hover:text-signal"><CloseIcon className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-signal-soft/60 p-5">
            <h2 className="font-display text-base font-semibold text-signal-deep">A note on privacy</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">Blocking is mutual in Relay: neither person can start a new chat, add the other to a group or see their stories. Existing conversations stay readable but cannot receive new messages.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
