import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Media } from "@/models/Media";
import { getChat } from "@/lib/queries";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});
const patchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  iconId: z.string().max(100).optional(),
});

type Context = RouteContext<"/api/chats/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();
    const chat = await getChat(id, session.userId);
    if (!chat) return fail("Chat not found", 404);
    return ok({ chat });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const body = patchSchema.parse(await readJson(request));
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("type admins")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    if (chat.type !== "group") return fail("Only groups can be edited", 400);
    if (!chat.admins.some((admin) => admin.toString() === session.userId)) {
      return fail("Only a group admin can edit these details", 403);
    }
    if (body.iconId) {
      if (
        !Types.ObjectId.isValid(body.iconId) ||
        !(await Media.exists({ _id: body.iconId, owner: session.userId }))
      ) {
        return fail("Icon not found", 404);
      }
    }

    await Chat.updateOne({ _id: id }, { $set: body });
    return ok({ chat: await getChat(id, session.userId) });
  } catch (error) {
    return handleError(error);
  }
}
