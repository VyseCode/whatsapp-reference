"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ChatDTO, UserDTO } from "@/lib/types";
import { apiFetch, jsonInit, lastSeenLabel } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import {
  ArchiveIcon,
  BlockIcon,
  CheckIcon,
  CloseIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/Icons";

export function ChatDetails({
  chat,
  meId,
  onChanged,
  onClose,
}: {
  chat: ChatDTO;
  meId: string;
  onChanged: () => void;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserDTO[]>([]);
  const [name, setName] = useState(chat.name);
  const [description, setDescription] = useState(chat.description);

  useEffect(() => {
    if (!adding || !query.trim()) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<{ items: UserDTO[] }>(
          `/api/users?q=${encodeURIComponent(query)}&limit=30`,
        );
        if (!cancelled) {
          setResults(
            data.items.filter(
              (user) => !chat.participants.some((member) => member.id === user.id),
            ),
          );
        }
      } catch {
        if (!cancelled) setError("Could not search people.");
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [adding, query, chat.participants]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="font-display text-lg font-semibold">
          {chat.type === "group" ? "Group details" : "Contact details"}
        </h2>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg p-1.5 text-muted hover:bg-paper">
            <CloseIcon className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-5">
        <div className="flex flex-col items-center text-center">
          <Avatar name={chat.name} color={chat.otherUser?.color ?? "#b8802f"} size="lg" />
          <p className="mt-3 font-display text-lg font-semibold">{chat.name}</p>
          <p className="text-xs text-muted">
            {chat.type === "group"
              ? `${chat.participants.length} members · ${chat.adminIds.length} admin${chat.adminIds.length === 1 ? "" : "s"}`
              : chat.otherUser
                ? lastSeenLabel(chat.otherUser.lastSeen)
                : ""}
          </p>
          {chat.type === "direct" && chat.otherUser?.about && (
            <p className="mt-3 text-sm text-muted">{chat.otherUser.about}</p>
          )}
        </div>

        {chat.type === "group" && (
          <>
            {chat.isAdmin && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => apiFetch(`/api/chats/${chat.id}`, jsonInit("PATCH", { name, description })));
                }}
                className="space-y-2 rounded-xl border border-line bg-paper/50 p-3"
              >
                <label className="block text-xs font-semibold uppercase tracking-wide text-muted">
                  Group name
                  <input aria-label="Group name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm normal-case tracking-normal outline-none focus:border-signal" />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wide text-muted">
                  Description
                  <input aria-label="Group description" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm normal-case tracking-normal outline-none focus:border-signal" />
                </label>
                <button type="submit" disabled={busy} className="rounded-lg bg-signal px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Save details</button>
              </form>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Members</h3>
                {chat.isAdmin && (
                  <button type="button" onClick={() => setAdding((value) => !value)} className="flex items-center gap-1 text-xs font-semibold text-signal hover:underline">
                    <PlusIcon className="h-3.5 w-3.5" /> Add
                  </button>
                )}
              </div>
              {adding && (
                <div className="mb-3 rounded-xl border border-line p-2">
                  <input
                    autoFocus
                    aria-label="Find a member to add"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      if (!event.target.value.trim()) setResults([]);
                    }}
                    placeholder="Search people"
                    className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-signal"
                  />
                  <div className="mt-2 space-y-1">
                    {results.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(() => apiFetch(`/api/chats/${chat.id}/members`, jsonInit("POST", { userId: user.id }))).then(() => {
                            setAdding(false);
                            setQuery("");
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-paper"
                      >
                        <span>{user.name}</span>
                        <PlusIcon className="h-4 w-4 text-signal" />
                      </button>
                    ))}
                    {query && results.length === 0 && <p className="px-2 py-2 text-xs text-muted">No matching people.</p>}
                  </div>
                </div>
              )}
              <div className="space-y-1">
                {chat.participants.map((member) => {
                  const admin = chat.adminIds.includes(member.id);
                  return (
                    <div key={member.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-paper">
                      <Avatar name={member.name} color={member.color} size="sm" online={member.online} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {member.name} {member.id === meId && <span className="text-xs font-normal text-muted">(you)</span>}
                        </p>
                        <p className="text-[11px] text-muted">{admin ? "Admin" : "Member"}</p>
                      </div>
                      {chat.isAdmin && member.id !== meId && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => run(() => apiFetch(`/api/chats/${chat.id}/admins`, jsonInit("POST", { userId: member.id, add: !admin })))}
                            aria-label={admin ? `Remove admin rights from ${member.name}` : `Make ${member.name} an admin`}
                            title={admin ? "Remove admin rights" : "Make admin"}
                            className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-signal"
                          >
                            <CheckIcon className="h-4 w-4" />
                          </button>
                          {!admin && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => run(() => apiFetch(`/api/chats/${chat.id}/members/${member.id}`, { method: "DELETE" }))}
                              aria-label={`Remove ${member.name} from group`}
                              className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-[#9a3730]"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {error && <p role="alert" className="rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">{error}</p>}
      </div>

      <div className="space-y-2 border-t border-line p-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => apiFetch(`/api/chats/${chat.id}/archive`, { method: "POST" }))}
          className="flex w-full items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-sm font-medium text-ink hover:bg-signal-soft"
        >
          <ArchiveIcon className="h-4 w-4" /> {chat.archived ? "Unarchive chat" : "Archive chat"}
        </button>
        {chat.type === "group" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await apiFetch(`/api/chats/${chat.id}/leave`, { method: "POST" });
                router.push("/chats");
                router.refresh();
              })
            }
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-[#9a3730] hover:bg-[#fbeceb]"
          >
            <BlockIcon className="h-4 w-4" /> Leave group
          </button>
        ) : (
          chat.otherUser && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await apiFetch("/api/blocks", jsonInit("POST", { userId: chat.otherUser?.id }));
                  router.push("/contacts");
                  router.refresh();
                })
              }
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-[#9a3730] hover:bg-[#fbeceb]"
            >
              <BlockIcon className="h-4 w-4" /> Block {chat.otherUser.name}
            </button>
          )
        )}
      </div>
    </div>
  );
}
