import { getSession } from "@/lib/auth";

export default async function ChatsPage() {
  const session = await getSession();
  return (
    <div className="p-8">
      <h1 className="font-display text-2xl font-semibold">Chats</h1>
      <p className="mt-2 text-sm text-muted">Signed in as {session?.email}.</p>
    </div>
  );
}
