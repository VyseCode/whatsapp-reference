import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getReport } from "@/lib/queries";
import { ChartIcon } from "@/components/Icons";

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  await connectDB();
  const report = await getReport(session.userId);

  const bars = [
    { label: "Messages sent", value: report.messagesSent, color: "#147d63" },
    { label: "Messages received", value: report.messagesReceived, color: "#b8802f" },
    { label: "Unread", value: report.unreadMessages, color: "#a4473f" },
  ];
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-signal">Your workspace</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-muted">A quiet summary of how you use Relay — computed live from your conversations.</p>
      </div>

      <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Conversations", value: report.chats, note: `${report.groups} group${report.groups === 1 ? "" : "s"}` },
          { label: "Contacts", value: report.contacts, note: `${report.blocked} blocked` },
          { label: "Active stories", value: report.storiesActive, note: `${report.storiesViewed} viewed by you` },
          { label: "Messages sent", value: report.messagesSent, note: "excluding deleted" },
          { label: "Unread messages", value: report.unreadMessages, note: "across all chats" },
          { label: "Story views", value: report.storiesViewed, note: "stories you opened" },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-ink">{card.value}</p>
            <p className="mt-1 text-xs text-muted">{card.note}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-2xl border border-line bg-white p-6">
          <div className="mb-6 flex items-center gap-2">
            <ChartIcon className="h-5 w-5 text-signal" />
            <h2 className="font-display text-lg font-semibold">Message activity</h2>
          </div>
          <div className="space-y-5">
            {bars.map((bar) => (
              <div key={bar.label}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="font-medium">{bar.label}</span>
                  <span className="tabular-nums text-muted">{bar.value}</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-paper">
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(2, (bar.value / max) * 100)}%`, backgroundColor: bar.color }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 border-t border-line pt-4 text-xs text-muted">Counts reflect messages you can still see, including group conversations.</p>
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-display text-lg font-semibold">Busiest conversation</h2>
            {report.busiestChat ? (
              <>
                <p className="mt-4 font-display text-2xl font-semibold text-signal-deep">{report.busiestChat.name}</p>
                <p className="mt-1 text-sm text-muted">{report.busiestChat.messages} messages sent by you</p>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted">Send a few messages to see your most active conversation here.</p>
            )}
          </section>
          <section className="rounded-2xl border border-line bg-signal-soft/60 p-6">
            <h2 className="font-display text-base font-semibold text-signal-deep">How this is calculated</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">Unread counts exclude your own messages, messages you deleted and tombstones. Delivery and read receipts are tracked per recipient, so a group message counts once per person who has read it.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
