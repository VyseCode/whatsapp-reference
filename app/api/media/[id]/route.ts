import { Types } from "mongoose";
import { getSession } from "@/lib/auth";
import { fail, handleError } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Media } from "@/models/Media";
import { Message } from "@/models/Message";
import { Story } from "@/models/Story";
import { mediaAdapter } from "@/lib/media-adapter";

export const runtime = "nodejs";

type Context = RouteContext<"/api/media/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = await context.params;
    if (!Types.ObjectId.isValid(id)) return fail("Invalid media id", 400);
    await connectDB();

    const media = await Media.findById(id)
      .select("owner filename mime size path")
      .lean();
    if (!media) return fail("Image not found", 404);

    let allowed = media.owner.toString() === session.userId;
    if (!allowed) {
      const [messages, story] = await Promise.all([
        Message.find({ mediaId: id }).select("chat").limit(100).lean(),
        Story.findOne({ mediaId: id }).select("owner").lean(),
      ]);
      const chatIds = messages.map((message) => message.chat);
      const [sharedChat, sharedStory] = await Promise.all([
        chatIds.length
          ? Chat.exists({ _id: { $in: chatIds }, participants: session.userId })
          : null,
        story && story.owner.toString() === session.userId ? true : null,
      ]);
      allowed = Boolean(sharedChat || sharedStory);
    }
    if (!allowed) return fail("You do not have access to this image", 403);

    const bytes = await mediaAdapter.read(media.path);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": media.mime,
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${media.filename.replace(/"/g, "")}"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
