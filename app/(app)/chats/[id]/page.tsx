import { notFound, redirect } from "next/navigation";
import { Types } from "mongoose";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { getChat, getChatsPage } from "@/lib/queries";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export default async function ChatPage(props: PageProps<"/chats/[id]">) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { id } = await props.params;
  if (!Types.ObjectId.isValid(id)) notFound();

  await connectDB();
  const [user, chat, chats] = await Promise.all([
    User.findById(session.userId).select("name color").lean(),
    getChat(id, session.userId),
    getChatsPage(session.userId, { limit: 50 }),
  ]);
  if (!user) redirect("/login");
  if (!chat) notFound();

  return (
    <ChatWorkspace
      me={{ id: session.userId, name: user.name, color: user.color }}
      initialChats={chats.items}
      initialChat={chat}
      initialCursor={chats.nextCursor}
    />
  );
}
