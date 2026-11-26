import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";
import { User } from "@/models/User";
import { userDTO } from "@/lib/serialize";
import type { LeanUser } from "@/lib/serialize";

const schema = z.object({
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { limit, cursor } = parsePagination(request.url, 20);
    await connectDB();
    const filter: Record<string, unknown> = { owner: session.userId };
    if (cursor && Types.ObjectId.isValid(cursor)) filter._id = { $lt: cursor };
    const docs = await Block.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean();
    const page = docs.slice(0, limit);
    const users = (await User.find({ _id: { $in: page.map((doc) => doc.blocked) } })
      .select("name phone color about lastSeen")
      .lean()) as unknown as LeanUser[];
    const byId = new Map(users.map((user) => [user._id.toString(), user]));
    return ok({
      items: page.flatMap((doc) => {
        const user = byId.get(doc.blocked.toString());
        return user ? [{ id: doc._id.toString(), user: userDTO(user) }] : [];
      }),
      nextCursor: docs.length > limit ? page[page.length - 1]._id.toString() : null,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { userId } = schema.parse(await readJson(request));
    if (userId === session.userId) return fail("You cannot block yourself", 400);
    await connectDB();
    if (!(await User.exists({ _id: userId }))) {
      return fail("That user does not exist", 404);
    }

    const block = await Block.findOneAndUpdate(
      { owner: session.userId, blocked: userId },
      { $setOnInsert: { owner: session.userId, blocked: userId } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    return ok({ id: block?._id.toString() ?? "", userId }, 201);
  } catch (error) {
    return handleError(error);
  }
}
