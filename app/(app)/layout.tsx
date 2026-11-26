import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session || !Types.ObjectId.isValid(session.userId)) redirect("/login");

  await connectDB();
  const user = await User.findById(session.userId)
    .select("name color")
    .lean();
  if (!user) redirect("/login");

  return (
    <AppShell user={{ name: user.name, color: user.color }}>
      {children}
    </AppShell>
  );
}
