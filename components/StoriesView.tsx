"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { StoryDTO } from "@/lib/types";
import { apiFetch, jsonInit } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";
import { CloseIcon, ImageIcon, PlusIcon, StoriesIcon } from "@/components/Icons";

function hoursLeft(expiresAt: string): string {
  const hours = Math.max(0, (new Date(expiresAt).getTime() - Date.now()) / 3600000);
  return hours < 1 ? `${Math.max(1, Math.round(hours * 60))}m left` : `${Math.floor(hours)}h left`;
}

function StoryRing({ story, active }: { story: StoryDTO; active: boolean }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const start = setTimeout(() => setNow(Date.now()), 0);
    const tick = setInterval(() => setNow(Date.now()), 60000);
    return () => {
      clearTimeout(start);
      clearInterval(tick);
    };
  }, []);
  const total = 24 * 3600000;
  const elapsed = now
    ? Math.min(1, Math.max(0, (now - new Date(story.createdAt).getTime()) / total))
    : 0;
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative inline-flex h-14 w-14 items-center justify-center">
      <svg viewBox="0 0 56 56" className="absolute inset-0 h-14 w-14 -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="#dcded9" strokeWidth="2.5" />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={active ? "#147d63" : "#b8802f"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - elapsed)}
        />
      </svg>
      <Avatar name={story.owner.name} color={story.owner.color} size="sm" />
    </span>
  );
}

export function StoriesView({
  initialStories,
  initialCursor,
  myStories,
}: {
  initialStories: StoryDTO[];
  initialCursor: string | null;
  myStories: StoryDTO[];
}) {
  const [stories, setStories] = useState(initialStories);
  const [mine, setMine] = useState(myStories);
  const [cursor, setCursor] = useState(initialCursor);
  const [composing, setComposing] = useState(false);
  const [kind, setKind] = useState<"text" | "image">("text");
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [active, setActive] = useState<StoryDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [feed, own] = await Promise.all([
      apiFetch<{ items: StoryDTO[]; nextCursor: string | null }>("/api/stories?limit=50"),
      apiFetch<{ items: StoryDTO[] }>("/api/stories?mine=true"),
    ]);
    setStories(feed.items);
    setCursor(feed.nextCursor);
    setMine(own.items);
  }

  async function openStory(story: StoryDTO) {
    setActive(story);
    setError("");
    if (story.mine) return;
    try {
      const data = await apiFetch<{ story: StoryDTO }>(`/api/stories/${story.id}`);
      setActive((current) => (current?.id === story.id ? { ...current, ...data.story, owner: story.owner } : current));
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this story.");
    }
  }

  async function createStory() {
    if (kind === "text" && !text.trim()) {
      setError("Write something for your story.");
      return;
    }
    if (kind === "image" && !image) {
      setError("Choose an image first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let mediaId = "";
      if (image) {
        const form = new FormData();
        form.append("file", image);
        const uploaded = await apiFetch<{ id: string }>("/api/media", {
          method: "POST",
          body: form,
          headers: { "Idempotency-Key": `story-${Date.now()}-${image.name}` },
        });
        mediaId = uploaded.id;
      }
      await apiFetch("/api/stories", jsonInit("POST", { kind, text, mediaId }));
      setComposing(false);
      setKind("text");
      setText("");
      setImage(null);
      setNotice("Your story is live for 24 hours.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish the story.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteStory(id: string) {
    setBusy(true);
    await apiFetch(`/api/stories/${id}`, { method: "DELETE" }).catch(() => undefined);
    setBusy(false);
    setActive(null);
    await refresh();
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-signal">Moments</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Stories</h1>
        <p className="mt-1 text-sm text-muted">Small updates from your people. Everything here fades after 24 hours.</p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-[#fbeceb] px-4 py-2.5 text-sm text-[#9a3730]">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-signal-soft px-4 py-2.5 text-sm text-signal-deep">{notice}</p>}

      <section aria-label="Active stories" className="mb-8 rounded-2xl border border-line bg-white p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Active now</h2>
          <span className="text-xs text-muted">{stories.length} stories</span>
        </div>
        {stories.length === 0 && mine.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-signal-soft text-signal"><StoriesIcon className="h-6 w-6" /></span>
            <p className="mt-4 font-display text-base font-semibold">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted">Share a thought or a photo — it will disappear in a day.</p>
          </div>
        ) : (
          <div className="flex gap-5 overflow-x-auto pb-2">
            <button type="button" onClick={() => setComposing(true)} className="flex w-16 shrink-0 flex-col items-center gap-2">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-signal text-signal"><PlusIcon className="h-6 w-6" /></span>
              <span className="w-full truncate text-center text-[11px] font-medium text-muted">Your story</span>
            </button>
            {stories.map((story) => (
              <button key={story.id} type="button" onClick={() => void openStory(story)} className="flex w-16 shrink-0 flex-col items-center gap-2">
                <StoryRing story={story} active={!story.viewedByMe} />
                <span className={`w-full truncate text-center text-[11px] font-medium ${story.viewedByMe ? "text-muted" : "text-ink"}`}>{story.owner.name.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Story feed" className="grid gap-4 sm:grid-cols-2">
          {stories.length === 0 && (
            <p className="rounded-2xl border border-line bg-white px-5 py-10 text-center text-sm text-muted sm:col-span-2">Stories from your contacts will appear here.</p>
          )}
          {stories.map((story) => (
            <button key={story.id} type="button" onClick={() => void openStory(story)} className="rounded-2xl border border-line bg-white p-5 text-left transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <Avatar name={story.owner.name} color={story.owner.color} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{story.owner.name}</p>
                  <p className="text-[11px] text-muted">{hoursLeft(story.expiresAt)} · {story.viewCount} views</p>
                </div>
              </div>
              {story.kind === "image" && story.mediaId ? (
                <div className="mt-4 flex h-28 items-center justify-center rounded-xl bg-paper text-muted"><ImageIcon className="h-7 w-7" /></div>
              ) : (
                <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-ink/85">{story.text}</p>
              )}
              <p className="mt-4 text-[11px] font-semibold text-signal">{story.viewedByMe ? "Viewed" : "Tap to view"} →</p>
            </button>
          ))}
          {cursor && <div className="sm:col-span-2 text-center"><button type="button" onClick={() => void refresh()} className="text-xs font-semibold text-signal hover:underline">Refresh stories</button></div>}
        </section>

        <aside className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-display text-lg font-semibold">Your story</h2>
          <p className="mt-1 text-xs text-muted">Only people in your contacts can see these.</p>
          <button type="button" onClick={() => setComposing(true)} className="mt-4 w-full rounded-xl bg-signal px-3 py-2 text-sm font-semibold text-white hover:bg-signal-deep">Share an update</button>
          <div className="mt-5 space-y-2">
            {mine.length === 0 && <p className="rounded-xl bg-paper px-3 py-4 text-center text-xs text-muted">You have no active stories.</p>}
            {mine.map((story) => (
              <div key={story.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{story.kind === "image" ? "Photo story" : story.text}</p>
                  <p className="text-[10px] text-muted">{hoursLeft(story.expiresAt)} · {story.viewCount} views</p>
                </div>
                <button type="button" disabled={busy} onClick={() => void deleteStory(story.id)} aria-label="Delete story" className="rounded-lg p-1.5 text-muted hover:bg-[#fbeceb] hover:text-[#9a3730]"><CloseIcon className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {composing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4" onMouseDown={() => setComposing(false)}>
          <div role="dialog" aria-modal="true" aria-label="Create a story" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">New story</h2>
              <button type="button" onClick={() => setComposing(false)} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-paper"><CloseIcon className="h-5 w-5" /></button>
            </div>
            <div className="mb-4 flex gap-2">
              {(["text", "image"] as const).map((value) => (
                <button key={value} type="button" onClick={() => setKind(value)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium capitalize ${kind === value ? "bg-signal text-white" : "bg-paper text-muted"}`}>{value}</button>
              ))}
            </div>
            {kind === "text" ? (
              <textarea aria-label="Story text" value={text} onChange={(event) => setText(event.target.value)} maxLength={600} rows={4} placeholder="What's happening?" className="w-full rounded-xl border border-line p-3 text-sm outline-none focus:border-signal" />
            ) : (
              <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-paper/50 text-muted hover:border-signal">
                <ImageIcon className="h-7 w-7" />
                <span className="mt-2 text-sm">{image ? image.name : "Choose an image"}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" aria-label="Story image" onChange={(event) => setImage(event.target.files?.[0] ?? null)} />
              </label>
            )}
            {error && <p role="alert" className="mt-3 rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">{error}</p>}
            <button type="button" disabled={busy} onClick={() => void createStory()} className="mt-4 w-full rounded-xl bg-signal px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Publishing…" : "Share story"}</button>
          </div>
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4" onMouseDown={() => setActive(null)}>
          <div role="dialog" aria-modal="true" aria-label={`Story from ${active.owner.name}`} onMouseDown={(event) => event.stopPropagation()} className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="absolute left-4 right-4 top-4 z-10 flex items-center justify-between">
              <div className="flex items-center gap-2 rounded-full bg-ink/60 px-2.5 py-1.5 text-white">
                <Avatar name={active.owner.name} color={active.owner.color} size="sm" />
                <span className="text-xs font-semibold">{active.owner.name}</span>
              </div>
              <button type="button" onClick={() => setActive(null)} aria-label="Close story" className="rounded-full bg-ink/50 p-1.5 text-white"><CloseIcon className="h-5 w-5" /></button>
            </div>
            <div className="flex min-h-[420px] items-center justify-center bg-[#1c2421] p-6 pt-20">
              {active.kind === "image" && active.mediaId ? (
                <Image src={`/api/media/${active.mediaId}`} alt="Story image" width={480} height={320} unoptimized className="max-h-[320px] w-full rounded-xl object-contain" />
              ) : (
                <p className="text-center font-display text-2xl leading-snug text-white">{active.text}</p>
              )}
            </div>
            <div className="flex items-center justify-between px-5 py-4 text-xs text-muted">
              <span>{hoursLeft(active.expiresAt)}</span>
              <span>{active.viewCount} views</span>
              {active.mine && <button type="button" disabled={busy} onClick={() => void deleteStory(active.id)} className="font-semibold text-[#9a3730] hover:underline">Delete</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
