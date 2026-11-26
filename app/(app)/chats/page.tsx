import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { getChatsPage } from "@/lib/queries";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { ChatWorkspaceSkeleton } from "@/components/ChatWorkspaceSkeleton";

async function ChatsContent() {
  const session = await getSession();
  if (!session) redirect("/login");
  await connectDB();

  const [user, chats] = await Promise.all([
    User.findById(session.userId).select("name color").lean(),
    getChatsPage(session.userId, { limit: 50 }),
  ]);
  if (!user) redirect("/login");

  return (
    <ChatWorkspace
      me={{ id: session.userId, name: user.name, color: user.color }}
      initialChats={chats.items}
      initialChat={null}
      initialCursor={chats.nextCursor}
    />
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<ChatWorkspaceSkeleton />}>
      <ChatsContent />
    </Suspense>
  );
}
