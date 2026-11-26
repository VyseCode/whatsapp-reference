"use client";

import { useEffect, useState } from "react";
import type { UserDTO } from "@/lib/types";
import { apiFetch, jsonInit } from "@/lib/client-api";
import { Avatar } from "@/components/Avatar";

const COLORS = ["#147d63", "#b0643d", "#395f9e", "#7a4f8f", "#a4473f", "#2f6f7c", "#b8802f", "#4c6b3c"];

export function SettingsForm({
  user,
}: {
  user: Omit<UserDTO, "online"> & { email: string; lastSeen: string };
}) {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    const timer = setTimeout(
      () => setOnline(Date.now() - new Date(user.lastSeen).getTime() < 60000),
      0,
    );
    return () => clearTimeout(timer);
  }, [user.lastSeen]);
  const [name, setName] = useState(user.name);
  const [about, setAbout] = useState(user.about);
  const [color, setColor] = useState(user.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function save() {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await apiFetch("/api/users/me", jsonInit("PATCH", { name, about, color }));
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="font-display text-lg font-semibold">Profile</h2>
        <p className="mt-1 text-sm text-muted">This is how you appear in chats and stories.</p>

        <div className="mt-6 flex items-center gap-4 rounded-xl bg-paper/60 p-4">
          <Avatar name={name} color={color} size="lg" />
          <div>
            <p className="font-semibold">{name}</p>
            <p className="text-xs text-muted">{user.email} · {user.phone}</p>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">Display name</span>
            <input aria-label="Display name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={60} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-signal" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">About</span>
            <textarea aria-label="About" value={about} onChange={(event) => setAbout(event.target.value)} maxLength={240} rows={3} placeholder="A short line about you" className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-signal" />
          </label>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Avatar colour</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((option) => (
                <button key={option} type="button" onClick={() => setColor(option)} aria-label={`Use colour ${option}`} aria-pressed={color === option} style={{ backgroundColor: option }} className={`h-9 w-9 rounded-full border-2 ${color === option ? "border-ink" : "border-white shadow"}`} />
              ))}
            </div>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#9a3730]">{error}</p>}
        {saved && <p role="status" className="mt-4 rounded-lg bg-signal-soft px-3 py-2 text-sm text-signal-deep">Changes saved.</p>}

        <button type="button" onClick={() => void save()} disabled={busy} className="mt-6 rounded-xl bg-signal px-5 py-2.5 text-sm font-semibold text-white hover:bg-signal-deep disabled:opacity-50">{busy ? "Saving…" : "Save changes"}</button>
      </section>

      <aside className="space-y-5">
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="font-display text-lg font-semibold">Presence</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">You appear online while Relay is open. Contacts see your last-seen time when you step away.</p>
          <p className="mt-4 rounded-xl bg-paper px-3 py-2 text-xs text-muted">Current status: <span className="font-semibold text-signal-deep">{online ? "Online" : "Away"}</span></p>
        </section>
        <section className="rounded-2xl border border-line bg-signal-soft/60 p-6">
          <h2 className="font-display text-base font-semibold text-signal-deep">Reference build</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">Media lives on local disk behind a storage adapter. Passwords are hashed with bcrypt and sessions are signed JWTs in HTTP-only cookies.</p>
        </section>
      </aside>
    </div>
  );
}
