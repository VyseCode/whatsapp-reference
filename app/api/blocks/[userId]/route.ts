import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";

const paramsSchema = z.object({
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
});

type Context = RouteContext<"/api/blocks/[userId]">;

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { userId } = paramsSchema.parse(await context.params);
    await connectDB();
    await Block.deleteOne({ owner: session.userId, blocked: userId });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
