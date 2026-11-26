import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { User } from "@/models/User";
import { getChatPresence } from "@/lib/queries";
import { isOnline } from "@/lib/serialize";

const schema = z.object({
  typingIn: z.string().nullable().optional(),
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const chatId = new URL(request.url).searchParams.get("chatId");
    await connectDB();
    if (chatId) {
      if (!Types.ObjectId.isValid(chatId)) return fail("Invalid chat id", 400);
      return ok({ presence: await getChatPresence(chatId, session.userId) });
    }
    const me = await User.findById(session.userId)
      .select("lastSeen typingIn")
      .lean();
    if (!me) return fail("Account not found", 404);
    return ok({
      presence: {
        userId: session.userId,
        online: isOnline(me.lastSeen),
        lastSeen: me.lastSeen.toISOString(),
        typingIn: me.typingIn ?? null,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { typingIn } = schema.parse(await readJson(request));
    await connectDB();

    if (typingIn !== null && typingIn !== undefined) {
      if (!Types.ObjectId.isValid(typingIn)) return fail("Invalid chat id", 400);
      if (!(await Chat.exists({ _id: typingIn, participants: session.userId }))) {
        return fail("Chat not found", 404);
      }
    }
    await User.updateOne(
      { _id: session.userId },
      { $set: { lastSeen: new Date(), typingIn: typingIn ?? undefined } },
    );
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
