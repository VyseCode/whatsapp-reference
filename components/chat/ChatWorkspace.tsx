"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ChatDTO, MessageDTO, PageResult, PresenceDTO } from "@/lib/types";
import { apiFetch, jsonInit, dayLabel, lastSeenLabel, relativeTime } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import { MessageRow } from "@/components/chat/MessageRow";
import { ChatDetails } from "@/components/chat/ChatDetails";
import { ForwardDialog, NewChatDialog } from "@/components/chat/Dialogs";
import {
  ArchiveIcon,
  ArrowLeftIcon,
  ChatIcon,
  ImageIcon,
  InfoIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  SmileIcon,
} from "@/components/Icons";

type Props = {
  me: { id: string; name: string; color: string };
  initialChats: ChatDTO[];
  initialChat: ChatDTO | null;
  initialCursor: string | null;
};

function mergeMessages(current: MessageDTO[], incoming: MessageDTO[]): MessageDTO[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function ChatWorkspace({ me, initialChats, initialChat, initialCursor }: Props) {
  const router = useRouter();
  const [chats, setChats] = useState<ChatDTO[]>(initialChats);
  const [chatCursor, setChatCursor] = useState<string | null>(initialCursor);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChat?.id ?? initialChats[0]?.id ?? null,
  );
  const [chat, setChat] = useState<ChatDTO | null>(initialChat ?? initialChats[0] ?? null);
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [searchResults, setSearchResults] = useState<MessageDTO[] | null>(null);
  const [messageCursor, setMessageCursor] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<MessageDTO | null>(null);
  const [chatQuery, setChatQuery] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<MessageDTO | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [presence, setPresence] = useState<PresenceDTO[]>([]);
  const [mobileOpen, setMobileOpen] = useState(Boolean(initialChat || initialChats.length));
  const [typing, setTyping] = useState(false);

  const selectedRef = useRef<string | null>(selectedId);
  const typingRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    typingRef.current = typing;
  }, [typing]);

  const refreshChats = useCallback(async () => {
    try {
      const data = await apiFetch<PageResult<ChatDTO>>(
        `/api/chats?limit=50${archived ? "&archived=true" : ""}`,
      );
      setChats(data.items);
      setChatCursor(data.nextCursor);
    } catch {
      setError("Could not refresh conversations.");
    }
  }, [archived]);

  const loadConversation = useCallback(async (id: string) => {
    setLoadingMessages(true);
    setError("");
    setSearchResults(null);
    setChatQuery("");
    try {
      const [detail, page, presenceData] = await Promise.all([
        apiFetch<{ chat: ChatDTO }>(`/api/chats/${id}`),
        apiFetch<PageResult<MessageDTO>>(`/api/chats/${id}/messages?limit=40`),
        apiFetch<{ presence: PresenceDTO[] }>(`/api/presence?chatId=${id}`),
      ]);
      setChat(detail.chat);
      setMessages(page.items);
      setMessageCursor(page.nextCursor);
      setPresence(presenceData.presence);
      await apiFetch(`/api/chats/${id}/read`, { method: "POST" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load this conversation.");
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const timer = setTimeout(() => void loadConversation(selectedId), 0);
    return () => clearTimeout(timer);
  }, [selectedId, loadConversation]);

  useEffect(() => {
    const poll = setInterval(async () => {
      const id = selectedRef.current;
      if (!id) return;
      try {
        const [page, presenceData] = await Promise.all([
          apiFetch<PageResult<MessageDTO>>(`/api/chats/${id}/messages?limit=40`),
          apiFetch<{ presence: PresenceDTO[] }>(`/api/presence?chatId=${id}`),
        ]);
        setMessages((current) => mergeMessages(current, page.items));
        setPresence(presenceData.presence);
      } catch {
        /* transient polling failures are silent; the next tick retries */
      }
    }, 5000);
    const chatsPoll = setInterval(refreshChats, 15000);
    return () => {
      clearInterval(poll);
      clearInterval(chatsPoll);
    };
  }, [refreshChats]);

  useEffect(() => {
    const heartbeat = setInterval(() => {
      const id = selectedRef.current;
      if (!id) return;
      void apiFetch("/api/presence", jsonInit("POST", { typingIn: typingRef.current ? id : null })).catch(() => undefined);
    }, 20000);
    return () => clearInterval(heartbeat);
  }, []);

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, []);

  useEffect(() => {
    if (searchResults === null && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, searchResults]);

  useEffect(() => {
    if (!chatQuery.trim()) return;
    const id = selectedRef.current;
    if (!id) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<PageResult<MessageDTO>>(
          `/api/chats/${id}/messages?q=${encodeURIComponent(chatQuery.trim())}&limit=50`,
        );
        if (!cancelled) setSearchResults(data.items);
      } catch {
        if (!cancelled) setSearchResults([]);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [chatQuery]);

  function noteTyping() {
    if (!typing) {
      setTyping(true);
      void apiFetch("/api/presence", jsonInit("POST", { typingIn: selectedId })).catch(() => undefined);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      setTyping(false);
      void apiFetch("/api/presence", jsonInit("POST", { typingIn: null })).catch(() => undefined);
    }, 2500);
  }

  async function refreshAfterAction(id: string | null) {
    if (id) await loadConversation(id);
    await refreshChats();
  }

  async function sendMessage(kind: "text" | "image", text: string, mediaId = "") {
    if (!selectedId || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(
        `/api/chats/${selectedId}/messages`,
        jsonInit("POST", { kind, text, mediaId, replyTo: replyTo?.id ?? null }),
      );
      setDraft("");
      setReplyTo(null);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      setTyping(false);
      void apiFetch("/api/presence", jsonInit("POST", { typingIn: null })).catch(() => undefined);
      await refreshAfterAction(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the message.");
    } finally {
      setBusy(false);
    }
  }

  async function sendImage(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setError("Images must be 5 MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const uploaded = await apiFetch<{ id: string }>("/api/media", {
        method: "POST",
        body: form,
        headers: { "Idempotency-Key": `ui-${Date.now()}-${file.name}` },
      });
      setBusy(false);
      await sendMessage("image", "", uploaded.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload the image.");
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = draft.trim();
    if (!value) return;
    void sendMessage("text", value);
  }

  async function react(messageId: string, emoji: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/messages/${messageId}/react`, jsonInit("POST", { emoji }));
      await refreshAfterAction(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the reaction.");
    } finally {
      setBusy(false);
    }
  }

  async function removeMessage(messageId: string, mode: "me" | "everyone") {
    setBusy(true);
    try {
      await apiFetch(`/api/messages/${messageId}?mode=${mode}`, { method: "DELETE" });
      await refreshAfterAction(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the message.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(messageId: string, text: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/messages/${messageId}`, jsonInit("PATCH", { text }));
      await refreshAfterAction(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not edit the message.");
    } finally {
      setBusy(false);
    }
  }

  async function loadOlder() {
    if (!selectedId || !messageCursor) return;
    setLoadingMessages(true);
    try {
      const data = await apiFetch<PageResult<MessageDTO>>(
        `/api/chats/${selectedId}/messages?limit=40&cursor=${messageCursor}`,
      );
      setMessages((current) => mergeMessages(current, data.items));
      setMessageCursor(data.nextCursor);
    } catch {
      setError("Could not load older messages.");
    } finally {
      setLoadingMessages(false);
    }
  }

  async function toggleArchive() {
    if (!selectedId) return;
    setBusy(true);
    try {
      await apiFetch(`/api/chats/${selectedId}/archive`, { method: "POST" });
      await refreshChats();
      setSelectedId(null);
      setChat(null);
      setMessages([]);
      setMobileOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not archive the chat.");
    } finally {
      setBusy(false);
    }
  }

  function chooseChat(id: string) {
    setSelectedId(id);
    setMobileOpen(true);
    router.replace(`/chats/${id}`);
  }

  const visibleMessages = searchResults ?? messages;
  const typingMembers = presence.filter(
    (person) => person.userId !== me.id && person.typingIn === selectedId,
  );
  const subtitle = typingMembers.length
    ? "typing…"
    : chat?.type === "group"
      ? `${chat.participants.length} members`
      : chat?.otherUser
        ? lastSeenLabel(chat.otherUser.lastSeen)
        : "";

  return (
    <div className="flex h-[calc(100dvh-112px)] min-h-[520px] lg:h-[calc(100dvh-1px)]">
      <section
        aria-label="Conversations"
        className={`w-full shrink-0 flex-col border-r border-line bg-white md:flex md:w-[330px] ${mobileOpen ? "hidden" : "flex"}`}
      >
        <div className="border-b border-line px-4 py-4">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="font-display text-xl font-semibold">Chats</h1>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              aria-label="Start a new conversation"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal text-white hover:bg-signal-deep"
            >
              <PlusIcon className="h-5 w-5" />
            </button>
          </div>
          <div className="relative mb-3">
            <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              aria-label="Search conversations"
              value={listQuery}
              onChange={(event) => setListQuery(event.target.value)}
              placeholder="Search chats"
              className="w-full rounded-xl border border-line bg-paper/60 py-2 pl-9 pr-3 text-sm outline-none focus:border-signal focus:bg-white"
            />
          </div>
          <div className="flex gap-1 rounded-xl bg-paper p-1 text-xs font-medium" role="tablist" aria-label="Chat filter">
            <button type="button" role="tab" aria-selected={!archived} onClick={() => setArchived(false)} className={`flex-1 rounded-lg py-1.5 ${!archived ? "bg-white text-ink shadow-sm" : "text-muted"}`}>All</button>
            <button type="button" role="tab" aria-selected={archived} onClick={() => setArchived(true)} className={`flex-1 rounded-lg py-1.5 ${archived ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Archived</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {chats.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-signal-soft text-signal"><ChatIcon className="h-6 w-6" /></span>
              <p className="mt-4 font-display text-base font-semibold">{archived ? "No archived chats" : listQuery ? "No matching chats" : "No conversations yet"}</p>
              <p className="mt-1 text-sm text-muted">
                {archived ? "Chats you archive will appear here." : listQuery ? "Try a different name or phrase." : "Start a conversation with someone from your contacts."}
              </p>
              {!archived && !listQuery && (
                <button type="button" onClick={() => setShowNew(true)} className="mt-4 rounded-xl bg-signal px-4 py-2 text-sm font-semibold text-white">Start a chat</button>
              )}
            </div>
          )}
          {chats.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseChat(item.id)}
              aria-current={selectedId === item.id ? "true" : undefined}
              className={`flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left transition-colors ${
                selectedId === item.id ? "bg-signal-soft/70" : "hover:bg-paper"
              }`}
            >
              <Avatar name={item.name} color={item.otherUser?.color ?? "#b8802f"} online={item.otherUser?.online} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{item.name}</span>
                  <span className="shrink-0 text-[10px] text-muted">{relativeTime(item.lastMessageAt)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted">{item.lastMessagePreview}</span>
                  {item.unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-signal px-1.5 text-[10px] font-semibold text-white">{item.unreadCount}</span>
                  )}
                </span>
              </span>
            </button>
          ))}
          {chatCursor && (
            <button type="button" onClick={() => void refreshChats()} className="w-full py-3 text-xs font-semibold text-signal hover:underline">Refresh conversations</button>
          )}
        </div>
      </section>

      <section aria-label="Conversation" className={`min-w-0 flex-1 flex-col bg-paper md:flex ${mobileOpen ? "flex" : "hidden"}`}>
        {!chat ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-signal-soft text-signal"><ChatIcon className="h-8 w-8" /></span>
            <h2 className="mt-5 font-display text-xl font-semibold">Pick a conversation</h2>
            <p className="mt-2 max-w-sm text-sm text-muted">Your messages, photos and group updates live here. Choose a chat on the left to get started.</p>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-5">
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Back to conversations" className="rounded-lg p-1.5 text-muted hover:bg-paper md:hidden">
                <ArrowLeftIcon className="h-5 w-5" />
              </button>
              <Avatar name={chat.name} color={chat.otherUser?.color ?? "#b8802f"} size="sm" online={chat.otherUser?.online} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{chat.name}</p>
                <p className={`truncate text-[11px] ${typingMembers.length ? "font-semibold text-signal" : "text-muted"}`}>{subtitle}</p>
              </div>
              <div className="relative">
                <button type="button" onClick={() => {
                  const next = chatQuery ? "" : " ";
                  setChatQuery(next);
                  if (!next.trim()) setSearchResults(null);
                }} aria-label="Search in conversation" className="rounded-lg p-2 text-muted hover:bg-paper">
                  <SearchIcon className="h-5 w-5" />
                </button>
              </div>
              <button type="button" onClick={() => setShowDetails((value) => !value)} aria-label="Conversation details" aria-expanded={showDetails} className={`rounded-lg p-2 hover:bg-paper ${showDetails ? "text-signal" : "text-muted"}`}>
                <InfoIcon className="h-5 w-5" />
              </button>
            </header>

            {chatQuery !== "" && (
              <div className="border-b border-line bg-white px-4 py-2">
                <input
                  autoFocus
                  aria-label="Search messages in this chat"
                  value={chatQuery.trim()}
                  onChange={(event) => {
                    setChatQuery(event.target.value);
                    if (!event.target.value.trim()) setSearchResults(null);
                  }}
                  placeholder="Search messages"
                  className="w-full rounded-lg border border-line px-3 py-1.5 text-sm outline-none focus:border-signal"
                />
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-6">
              {error && <p role="alert" className="rounded-xl bg-[#fbeceb] px-4 py-2 text-sm text-[#9a3730]">{error}</p>}
              {messageCursor && searchResults === null && (
                <div className="text-center">
                  <button type="button" onClick={() => void loadOlder()} disabled={loadingMessages} className="rounded-xl border border-line bg-white px-4 py-1.5 text-xs font-medium text-muted hover:text-signal disabled:opacity-50">
                    {loadingMessages ? "Loading…" : "Load older messages"}
                  </button>
                </div>
              )}
              {loadingMessages && visibleMessages.length === 0 && (
                <p className="py-10 text-center text-sm text-muted">Loading messages…</p>
              )}
              {!loadingMessages && visibleMessages.length === 0 && (
                <div className="flex flex-col items-center py-16 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-signal"><ChatIcon className="h-6 w-6" /></span>
                  <p className="mt-4 font-display text-base font-semibold">{searchResults !== null ? "No messages found" : "Say hello"}</p>
                  <p className="mt-1 text-sm text-muted">{searchResults !== null ? "Try a different search term." : "This conversation is empty. Send the first message below."}</p>
                </div>
              )}
              {visibleMessages.map((message, index) => {
                const day = dayLabel(message.createdAt);
                const showDay =
                  index === 0 ||
                  dayLabel(visibleMessages[index - 1].createdAt) !== day;
                return (
                  <div key={message.id} className="space-y-3">
                    {showDay && (
                      <div className="flex justify-center">
                        <span className="rounded-full bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted shadow-sm">{day}</span>
                      </div>
                    )}
                    <MessageRow
                      message={message}
                      isGroup={chat.type === "group"}
                      busy={busy}
                      onReact={(emoji) => void react(message.id, emoji)}
                      onReply={() => setReplyTo(message)}
                      onForward={() => setForwardMessage(message)}
                      onDelete={(mode) => void removeMessage(message.id, mode)}
                      onSaveEdit={(text) => void saveEdit(message.id, text)}
                    />
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={submit} className="border-t border-line bg-white px-3 py-3 sm:px-5">
              {replyTo && (
                <div className="mb-2 flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-xs">
                  <span className="min-w-0 truncate"><span className="font-semibold text-signal-deep">{replyTo.sender?.name ?? "Message"}: </span>{replyTo.text || "Photo"}</span>
                  <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="ml-2 text-muted hover:text-ink">Cancel</button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" aria-label="Choose an image" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void sendImage(file);
                  event.target.value = "";
                }} />
                <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach an image" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-paper"><ImageIcon className="h-5 w-5" /></button>
                <button type="button" onClick={() => setDraft((value) => value + "👍")} aria-label="Add thumbs up" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-paper sm:flex"><SmileIcon className="h-5 w-5" /></button>
                <input
                  aria-label="Type a message"
                  value={draft}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    noteTyping();
                  }}
                  placeholder="Write a message…"
                  maxLength={4000}
                  className="min-w-0 flex-1 rounded-xl border border-line bg-paper/50 px-3.5 py-2.5 text-sm outline-none focus:border-signal focus:bg-white"
                />
                <button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal text-white hover:bg-signal-deep disabled:opacity-50"><SendIcon className="h-5 w-5" /></button>
              </div>
            </form>
          </>
        )}
      </section>

      {chat && showDetails && (
        <>
          <aside className="hidden w-[300px] shrink-0 border-l border-line xl:block">
            <ChatDetails key={chat.id} chat={chat} meId={me.id} onChanged={() => void refreshAfterAction(selectedId)} />
          </aside>
          <div className="fixed inset-0 z-40 bg-ink/30 xl:hidden" onMouseDown={() => setShowDetails(false)}>
            <div className="absolute right-0 top-0 h-full w-[min(340px,90vw)]" onMouseDown={(event) => event.stopPropagation()}>
              <ChatDetails key={chat.id} chat={chat} meId={me.id} onChanged={() => void refreshAfterAction(selectedId)} onClose={() => setShowDetails(false)} />
            </div>
          </div>
        </>
      )}

      {showNew && (
        <NewChatDialog
          onClose={() => setShowNew(false)}
          onCreated={(id) => {
            setShowNew(false);
            void refreshChats().then(() => chooseChat(id));
          }}
        />
      )}
      {forwardMessage && (
        <ForwardDialog
          chats={chats.filter((item) => item.id !== selectedId)}
          messageId={forwardMessage.id}
          onClose={() => setForwardMessage(null)}
          onDone={() => {
            setForwardMessage(null);
            void refreshChats();
          }}
        />
      )}

      {chat && chat.archived && (
        <button type="button" onClick={() => void toggleArchive()} className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-muted shadow-lg xl:bottom-6 xl:right-[320px]">
          <ArchiveIcon className="h-4 w-4" /> Unarchive
        </button>
      )}
    </div>
  );
}
