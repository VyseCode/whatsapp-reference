import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getMyStories, getStoryFeed } from "@/lib/queries";
import { StoriesView } from "@/components/StoriesView";

export default async function StoriesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  await connectDB();
  const [feed, mine] = await Promise.all([
    getStoryFeed(session.userId, { limit: 50 }),
    getMyStories(session.userId),
  ]);
  return (
    <StoriesView
      initialStories={feed.items}
      initialCursor={feed.nextCursor}
      myStories={mine}
    />
  );
}
