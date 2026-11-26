import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { SettingsForm } from "@/components/SettingsForm";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  await connectDB();
  const user = await User.findById(session.userId)
    .select("name email phone color about lastSeen")
    .lean();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-signal">Account</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted">Keep your profile current and check how your status appears to others.</p>
      </div>
      <SettingsForm
        user={{
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          color: user.color,
          about: user.about,
          lastSeen: user.lastSeen.toISOString(),
        }}
      />
    </div>
  );
}
