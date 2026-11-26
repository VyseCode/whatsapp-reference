import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";
import { Chat, MAX_PARTICIPANTS } from "@/models/Chat";
import { User } from "@/models/User";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});
const schema = z.object({
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
});

type Context = RouteContext<"/api/chats/[id]/members">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { userId } = schema.parse(await readJson(request));
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("type admins participants")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    if (chat.type !== "group") return fail("Direct chats cannot have members added", 400);
    if (!chat.admins.some((admin) => admin.toString() === session.userId)) {
      return fail("Only a group admin can add members", 403);
    }
    if (chat.participants.some((member) => member.toString() === userId)) {
      return fail("That person is already in the group", 409);
    }
    if (chat.participants.length >= MAX_PARTICIPANTS) {
      return fail("This group is full", 400);
    }
    if (!(await User.exists({ _id: userId }))) return fail("That user does not exist", 404);
    if (
      await Block.exists({
        $or: [
          { owner: session.userId, blocked: userId },
          { owner: userId, blocked: session.userId },
        ],
      })
    ) {
      return fail("That person cannot be added because of a block", 403);
    }

    await Chat.updateOne({ _id: id }, { $addToSet: { participants: userId } });
    return ok({ ok: true, userId }, 201);
  } catch (error) {
    return handleError(error);
  }
}
