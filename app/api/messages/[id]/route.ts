import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Message } from "@/models/Message";
import { Reaction } from "@/models/Reaction";
import { User } from "@/models/User";
import { userDTO, type LeanUser } from "@/lib/serialize";

const EDIT_WINDOW_MS = 15 * 60 * 1000;
const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid message id"),
});
const patchSchema = z.object({
  text: z.string().trim().min(1).max(4000),
});

type Context = RouteContext<"/api/messages/[id]">;

async function visibleMessage(id: string, viewerId: string) {
  const message = await Message.findOne({ _id: id, deletedFor: { $ne: viewerId } })
    .select("chat sender kind text createdAt editedAt deletedForEveryone deletedAt")
    .lean();
  if (!message) return null;
  if (!(await Chat.exists({ _id: message.chat, participants: viewerId }))) return null;
  return message;
}

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();
    const message = await visibleMessage(id, session.userId);
    if (!message) return fail("Message not found", 404);

    const [sender, reactions] = await Promise.all([
      User.findById(message.sender)
        .select("name phone color about lastSeen")
        .lean() as unknown as Promise<LeanUser | null>,
      Reaction.find({ message: id }).select("emoji").lean(),
    ]);
    const grouped = new Map<string, number>();
    for (const reaction of reactions) {
      grouped.set(reaction.emoji, (grouped.get(reaction.emoji) ?? 0) + 1);
    }
    return ok({
      message: {
        id,
        chatId: message.chat.toString(),
        sender: sender ? userDTO(sender) : null,
        mine: message.sender.toString() === session.userId,
        text: message.deletedForEveryone ? "This message was deleted" : message.text,
        deletedForEveryone: message.deletedForEveryone,
        editedAt: message.editedAt ? message.editedAt.toISOString() : null,
        reactions: [...grouped].map(([emoji, count]) => ({ emoji, count, mine: false })),
        createdAt: message.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { text } = patchSchema.parse(await readJson(request));
    await connectDB();

    const message = await visibleMessage(id, session.userId);
    if (!message) return fail("Message not found", 404);
    if (message.sender.toString() !== session.userId) {
      return fail("Only the sender can edit a message", 403);
    }
    if (message.kind !== "text") return fail("Images cannot be edited", 400);
    if (message.deletedForEveryone) return fail("Deleted messages cannot be edited", 410);
    if (Date.now() - message.createdAt.getTime() > EDIT_WINDOW_MS) {
      return fail("Messages can only be edited within 15 minutes", 409);
    }

    await Message.updateOne({ _id: id }, { $set: { text, editedAt: new Date() } });
    await Chat.updateOne(
      { _id: message.chat, lastMessageAt: message.createdAt },
      { $set: { lastMessagePreview: text.slice(0, 120) } },
    );
    return ok({ id, text });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const mode = z
      .enum(["me", "everyone"])
      .default("me")
      .parse(new URL(request.url).searchParams.get("mode") ?? "me");
    await connectDB();

    const message = await visibleMessage(id, session.userId);
    if (!message) return fail("Message not found", 404);

    if (mode === "me") {
      await Message.updateOne({ _id: id }, { $addToSet: { deletedFor: session.userId } });
      return ok({ ok: true, mode });
    }

    if (message.sender.toString() !== session.userId) {
      return fail("Only the sender can delete for everyone", 403);
    }
    if (message.deletedForEveryone) return ok({ ok: true, mode, alreadyDeleted: true });
    if (Date.now() - message.createdAt.getTime() > DELETE_WINDOW_MS) {
      return fail("Messages can only be deleted for everyone within 24 hours", 409);
    }

    const now = new Date();
    await Message.updateOne(
      { _id: id },
      {
        $set: {
          kind: "text",
          text: "",
          mediaId: "",
          deletedForEveryone: true,
          deletedAt: now,
        },
      },
    );
    await Reaction.deleteMany({ message: id });
    await Chat.updateOne(
      { _id: message.chat, lastMessageAt: message.createdAt },
      { $set: { lastMessagePreview: "This message was deleted" } },
    );
    return ok({ ok: true, mode, deletedAt: now.toISOString() });
  } catch (error) {
    return handleError(error);
  }
}
