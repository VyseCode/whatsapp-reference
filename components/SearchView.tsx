"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ChatDTO, UserDTO } from "@/lib/types";
import { apiFetch, jsonInit } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import { ChatIcon, PlusIcon, SearchIcon } from "@/components/Icons";

export function SearchView({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [people, setPeople] = useState<UserDTO[]>([]);
  const [chats, setChats] = useState<ChatDTO[]>([]);
  const [tab, setTab] = useState<"people" | "chats">("people");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [users, conversations] = await Promise.all([
          apiFetch<{ items: UserDTO[] }>(`/api/users?q=${encodeURIComponent(query)}&limit=50`),
          apiFetch<{ items: ChatDTO[] }>(`/api/chats?q=${encodeURIComponent(query)}&limit=50`),
        ]);
        if (!cancelled) {
          setPeople(users.items);
          setChats(conversations.items);
          setError("");
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Search failed.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function startChat(userId: string) {
    const chat = await apiFetch<{ id: string }>("/api/chats", jsonInit("POST", { type: "direct", userId }));
    router.push(`/chats/${chat.id}`);
  }

  async function addContact(userId: string) {
    setBusy(true);
    try {
      await apiFetch("/api/contacts", jsonInit("POST", { userId }));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add contact.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-signal">Find</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Search</h1>
        <p className="mt-1 text-sm text-muted">Look up people by name or phone, and find conversations by title.</p>
      </div>

      <div className="relative mb-5">
        <SearchIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          autoFocus
          aria-label="Search Relay"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setBusy(true);
          }}
          placeholder="Try a name, phone number or group name"
          className="w-full rounded-2xl border border-line bg-white py-3 pl-12 pr-4 text-sm outline-none focus:border-signal"
        />
      </div>

      <div className="mb-5 flex gap-2" role="tablist" aria-label="Search scope">
        {(["people", "chats"] as const).map((value) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={`rounded-xl px-4 py-2 text-sm font-medium capitalize ${tab === value ? "bg-signal text-white" : "bg-white text-muted border border-line"}`}>
            {value} <span className="ml-1 text-xs opacity-70">{value === "people" ? people.length : chats.length}</span>
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-[#fbeceb] px-4 py-2.5 text-sm text-[#9a3730]">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        {busy && <p className="px-5 py-8 text-center text-sm text-muted">Searching…</p>}
        {!busy && tab === "people" && people.length === 0 && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-signal-soft text-signal"><SearchIcon className="h-6 w-6" /></span>
            <p className="mt-4 font-display text-base font-semibold">No people found</p>
            <p className="mt-1 text-sm text-muted">Try another spelling or a phone number.</p>
          </div>
        )}
        {!busy && tab === "people" && people.map((user) => (
          <div key={user.id} className="flex items-center gap-3 border-b border-line/70 px-5 py-4 last:border-0">
            <Avatar name={user.name} color={user.color} size="md" online={user.online} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.phone}{user.about ? ` · ${user.about}` : ""}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => void addContact(user.id)} aria-label={`Add ${user.name} as contact`} className="rounded-lg p-2 text-muted hover:bg-signal-soft hover:text-signal"><PlusIcon className="h-4 w-4" /></button>
            <button type="button" disabled={busy} onClick={() => void startChat(user.id)} aria-label={`Message ${user.name}`} className="flex items-center gap-1.5 rounded-lg bg-signal px-3 py-2 text-xs font-semibold text-white hover:bg-signal-deep"><ChatIcon className="h-4 w-4" /> Message</button>
          </div>
        ))}
        {!busy && tab === "chats" && chats.length === 0 && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-signal-soft text-signal"><ChatIcon className="h-6 w-6" /></span>
            <p className="mt-4 font-display text-base font-semibold">No conversations found</p>
            <p className="mt-1 text-sm text-muted">Group names and descriptions are searchable.</p>
          </div>
        )}
        {!busy && tab === "chats" && chats.map((chat) => (
          <button key={chat.id} type="button" onClick={() => router.push(`/chats/${chat.id}`)} className="flex w-full items-center gap-3 border-b border-line/70 px-5 py-4 text-left last:border-0 hover:bg-paper">
            <Avatar name={chat.name} color={chat.otherUser?.color ?? "#b8802f"} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{chat.name}</p>
              <p className="truncate text-xs text-muted">{chat.lastMessagePreview}</p>
            </div>
            <span className="text-[11px] text-muted">{chat.type}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
