import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Message } from "@/models/Message";
import { getMessagesPage } from "@/lib/queries";
import { canSend, insertMessage, validateMedia } from "@/lib/messaging";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});
const schema = z.object({
  kind: z.enum(["text", "image"]).default("text"),
  text: z.string().trim().max(4000).default(""),
  mediaId: z.string().default(""),
  replyTo: z.string().nullable().optional(),
  forwardFrom: z.string().nullable().optional(),
});

type Context = RouteContext<"/api/chats/[id]/messages">;

export async function GET(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { limit, cursor } = parsePagination(request.url, 30);
    const q = new URL(request.url).searchParams.get("q") ?? undefined;
    await connectDB();

    const gate = await canSend(id, session.userId);
    if (!gate.ok) return fail(gate.error ?? "Not allowed", gate.status ?? 400);
    return ok(await getMessagesPage(id, session.userId, { limit, cursor, q }));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const body = schema.parse(await readJson(request));
    if (body.kind === "text" && !body.text) {
      return fail("Write a message first", 400);
    }
    if (body.kind === "image" && !body.mediaId) {
      return fail("Choose an image to send", 400);
    }
    await connectDB();

    const gate = await canSend(id, session.userId);
    if (!gate.ok) return fail(gate.error ?? "Not allowed", gate.status ?? 400);

    if (body.kind === "image") {
      const media = await validateMedia(body.mediaId, session.userId);
      if (!media.ok) return fail(media.error ?? "Invalid image", media.status ?? 400);
    }
    if (body.replyTo) {
      if (!Types.ObjectId.isValid(body.replyTo)) return fail("Invalid reply target", 400);
      if (!(await Message.exists({ _id: body.replyTo, chat: id }))) {
        return fail("Reply target not found", 404);
      }
    }
    if (body.forwardFrom) {
      if (!Types.ObjectId.isValid(body.forwardFrom)) return fail("Invalid forwarded message", 400);
      if (!(await Message.exists({ _id: body.forwardFrom }))) {
        return fail("Forwarded message not found", 404);
      }
    }

    const message = await insertMessage({
      chatId: id,
      sender: session.userId,
      kind: body.kind,
      text: body.text,
      mediaId: body.kind === "image" ? body.mediaId : "",
      replyTo: body.replyTo,
      forwardFrom: body.forwardFrom,
    });
    return ok(
      { id: message._id.toString(), status: message.status, createdAt: message.createdAt.toISOString() },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}
