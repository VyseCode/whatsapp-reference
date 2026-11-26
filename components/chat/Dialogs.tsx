"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ChatDTO, UserDTO } from "@/lib/types";
import { apiFetch, jsonInit } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import { CheckIcon, CloseIcon, ForwardIcon, PlusIcon, SearchIcon } from "@/components/Icons";

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[85vh] w-full max-w-md overflow-hidden rounded-2xl border border-line bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1.5 text-muted hover:bg-paper">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function NewChatDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (chatId: string) => void;
}) {
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserDTO[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<{ items: UserDTO[] }>(
          `/api/users?q=${encodeURIComponent(query)}&limit=50`,
        );
        if (!cancelled) setResults(data.items);
      } catch {
        if (!cancelled) setError("Could not load people. Try again.");
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function create() {
    if (mode === "group" && name.trim().length < 2) {
      setError("Give the group a name of at least 2 characters.");
      return;
    }
    if (mode === "group" && selected.length < 2) {
      setError("Select at least two other members.");
      return;
    }
    if (mode === "direct" && selected.length !== 1) {
      setError("Select one person to message.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const chat = await apiFetch<{ id: string }>(
        "/api/chats",
        jsonInit("POST", {
          type: mode,
          userId: mode === "direct" ? selected[0] : undefined,
          name: mode === "group" ? name.trim() : undefined,
          memberIds: mode === "group" ? selected : undefined,
        }),
      );
      onCreated(chat.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the chat.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setSelected((current) =>
      mode === "direct"
        ? [id]
        : current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id],
    );
  }

  return (
    <Modal title="Start a conversation" onClose={onClose}>
      <div className="mb-4 flex gap-2" role="tablist" aria-label="Conversation type">
        {(["direct", "group"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => {
              setMode(value);
              setSelected([]);
              setError("");
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium ${
              mode === value ? "bg-signal text-white" : "bg-paper text-muted"
            }`}
          >
            {value === "direct" ? "One person" : "New group"}
          </button>
        ))}
      </div>

      {mode === "group" && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">Group name</span>
          <input
            aria-label="Group name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Saturday Runners"
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-signal"
          />
        </label>
      )}

      <div className="relative mb-3">
        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          autoFocus
          aria-label="Search people"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or phone"
          className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-signal"
        />
      </div>

      <div className="space-y-1">
        {results.length === 0 && (
          <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-muted">
            No people match that search.
          </p>
        )}
        {results.map((user) => {
          const active = selected.includes(user.id);
          return (
            <button
              key={user.id}
              type="button"
              onClick={() => toggle(user.id)}
              aria-pressed={active}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                active ? "bg-signal-soft" : "hover:bg-paper"
              }`}
            >
              <Avatar name={user.name} color={user.color} size="sm" online={user.online} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                <span className="block truncate text-xs text-muted">{user.phone}</span>
              </span>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${active ? "border-signal bg-signal text-white" : "border-line"}`}>
                {active && <CheckIcon className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })}
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">{error}</p>}

      <button
        type="button"
        onClick={create}
        disabled={busy}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-signal px-4 py-2.5 text-sm font-semibold text-white hover:bg-signal-deep disabled:opacity-60"
      >
        <PlusIcon className="h-4 w-4" />
        {busy ? "Creating…" : mode === "direct" ? "Start chat" : "Create group"}
      </button>
    </Modal>
  );
}

export function ForwardDialog({
  chats,
  messageId,
  onClose,
  onDone,
}: {
  chats: ChatDTO[];
  messageId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function forward(chatId: string) {
    setBusy(true);
    try {
      await apiFetch("/api/messages/" + messageId + "/forward", jsonInit("POST", { chatId }));
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not forward the message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Forward message" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Choose a conversation to send this message to.</p>
      <div className="space-y-1">
        {chats.length === 0 && (
          <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-muted">No conversations yet.</p>
        )}
        {chats.map((chat) => (
          <button
            key={chat.id}
            type="button"
            disabled={busy}
            onClick={() => forward(chat.id)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-paper disabled:opacity-50"
          >
            <Avatar name={chat.name} color={chat.otherUser?.color ?? "#b8802f"} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{chat.name}</span>
            <ForwardIcon className="h-4 w-4 text-muted" />
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">{error}</p>}
    </Modal>
  );
}
