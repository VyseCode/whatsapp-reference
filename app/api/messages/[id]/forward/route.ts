import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Message } from "@/models/Message";
import { canSend, insertMessage } from "@/lib/messaging";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid message id"),
});
const schema = z.object({
  chatId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});

type Context = RouteContext<"/api/messages/[id]/forward">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { chatId } = schema.parse(await readJson(request));
    await connectDB();

    const source = await Message.findOne({ _id: id, deletedFor: { $ne: session.userId } })
      .select("chat text kind mediaId deletedForEveryone")
      .lean();
    if (!source) return fail("Message not found", 404);
    if (!(await Chat.exists({ _id: source.chat, participants: session.userId }))) {
      return fail("Message not found", 404);
    }

    const gate = await canSend(chatId, session.userId);
    if (!gate.ok) return fail(gate.error ?? "Not allowed", gate.status ?? 400);

    const forwarded = await insertMessage({
      chatId,
      sender: session.userId,
      kind: source.deletedForEveryone ? "text" : source.kind,
      text: source.deletedForEveryone ? "" : source.text,
      mediaId: source.deletedForEveryone ? "" : source.mediaId,
      forwardFrom: id,
    });
    return ok({ id: forwarded._id.toString(), chatId }, 201);
  } catch (error) {
    return handleError(error);
  }
}
