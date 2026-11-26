"use client";

import Image from "next/image";
import { useState } from "react";
import type { MessageDTO } from "@/lib/types";
import { timeLabel } from "@/lib/client-api";
import {
  CheckIcon,
  DoubleCheckIcon,
  EditIcon,
  ForwardIcon,
  ReplyIcon,
  TrashIcon,
} from "@/components/Icons";

const QUICK_REACTIONS = ["👍", "❤️", "🔥", "🙏"];

export function MessageRow({
  message,
  isGroup,
  busy,
  onReact,
  onReply,
  onForward,
  onDelete,
  onSaveEdit,
}: {
  message: MessageDTO;
  isGroup: boolean;
  busy: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onForward: () => void;
  onDelete: (mode: "me" | "everyone") => void;
  onSaveEdit: (text: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className={`group flex ${message.mine ? "justify-end" : "justify-start"}`}>
      <div className={`relative flex max-w-[min(86%,460px)] flex-col ${message.mine ? "items-end" : "items-start"}`}>
        {isGroup && !message.mine && message.sender && (
          <span className="mb-1 px-1 text-[11px] font-semibold text-signal-deep">
            {message.sender.name}
          </span>
        )}

        <div
          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-[0_2px_8px_-6px_rgba(0,0,0,0.4)] ${
            message.mine
              ? "rounded-br-md bg-signal-soft text-ink"
              : "rounded-bl-md border border-line bg-white text-ink"
          } ${message.deletedForEveryone ? "italic text-muted" : ""}`}
        >
          {message.forwarded && (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Forwarded
            </p>
          )}
          {message.replyTo && (
            <div className="mb-2 rounded-lg border-l-2 border-signal bg-white/70 px-2 py-1 text-xs text-muted">
              <p className="font-semibold text-signal-deep">{message.replyTo.senderName}</p>
              <p className="line-clamp-2">{message.replyTo.text}</p>
            </div>
          )}

          {editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim()) onSaveEdit(draft.trim());
                setEditing(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                aria-label="Edit message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2 py-1 text-sm outline-none focus:border-signal"
              />
              <button type="submit" disabled={busy} className="text-xs font-semibold text-signal">
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.text);
                }}
                className="text-xs text-muted"
              >
                Cancel
              </button>
            </form>
          ) : message.kind === "image" && message.mediaId ? (
            <Image
              src={`/api/media/${message.mediaId}`}
              alt="Message attachment"
              width={260}
              height={190}
              unoptimized
              className="h-auto w-full max-w-[260px] rounded-lg object-cover"
            />
          ) : (
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
          )}

          {message.reactions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {message.reactions.map((reaction) => (
                <button
                  key={reaction.emoji}
                  type="button"
                  disabled={busy}
                  onClick={() => onReact(reaction.emoji)}
                  aria-label={`Toggle ${reaction.emoji} reaction, ${reaction.count}`}
                  className={`rounded-full border px-2 py-0.5 text-xs ${
                    reaction.mine
                      ? "border-signal bg-white text-signal-deep"
                      : "border-line bg-white/80 text-muted"
                  }`}
                >
                  {reaction.emoji} {reaction.count}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-1 flex items-center gap-1 px-1 text-[10px] text-muted">
          <span>{timeLabel(message.createdAt)}</span>
          {message.editedAt && <span className="italic">edited</span>}
          {message.mine && !message.deletedForEveryone && (
            <span aria-label={`Status: ${message.status}`}>
              {message.status === "read" ? (
                <DoubleCheckIcon className="h-3.5 w-3.5 text-signal" />
              ) : message.status === "delivered" ? (
                <DoubleCheckIcon className="h-3.5 w-3.5" />
              ) : (
                <CheckIcon className="h-3.5 w-3.5" />
              )}
            </span>
          )}
        </div>

        {!message.deletedForEveryone && (
          <div className="relative mt-0.5">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Message actions"
              aria-expanded={menuOpen}
              className="rounded-full p-1 text-muted opacity-100 transition-opacity hover:bg-white focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.7" />
                <circle cx="12" cy="12" r="1.7" />
                <circle cx="19" cy="12" r="1.7" />
              </svg>
            </button>

            {menuOpen && (
              <div className={`absolute z-20 w-44 rounded-xl border border-line bg-white p-1 shadow-lg ${message.mine ? "right-0" : "left-0"}`}>
                <div className="flex items-center justify-around border-b border-line px-1 pb-2">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact(emoji);
                        closeMenu();
                      }}
                      aria-label={`React ${emoji}`}
                      className="rounded-lg px-1.5 py-1 text-base hover:bg-paper"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => { onReply(); closeMenu(); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-paper">
                  <ReplyIcon className="h-3.5 w-3.5" /> Reply
                </button>
                <button type="button" onClick={() => { onForward(); closeMenu(); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-paper">
                  <ForwardIcon className="h-3.5 w-3.5" /> Forward
                </button>
                {message.mine && message.kind === "text" && (
                  <button type="button" onClick={() => { setEditing(true); setDraft(message.text); closeMenu(); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-paper">
                    <EditIcon className="h-3.5 w-3.5" /> Edit
                  </button>
                )}
                <button type="button" onClick={() => { onDelete("me"); closeMenu(); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-amber hover:bg-paper">
                  <TrashIcon className="h-3.5 w-3.5" /> Delete for me
                </button>
                {message.mine && (
                  <button type="button" onClick={() => { onDelete("everyone"); closeMenu(); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#9a3730] hover:bg-paper">
                    <TrashIcon className="h-3.5 w-3.5" /> Delete for everyone
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
