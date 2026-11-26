import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";
import { User } from "@/models/User";
import { userDTO, type LeanUser } from "@/lib/serialize";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
});

type Context = RouteContext<"/api/users/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();
    const user = (await User.findById(id)
      .select("name phone color about lastSeen")
      .lean()) as unknown as LeanUser | null;
    if (!user) return fail("User not found", 404);
    const blocked = Boolean(
      await Block.exists({
        $or: [
          { owner: session.userId, blocked: id },
          { owner: id, blocked: session.userId },
        ],
      }),
    );
    return ok({ user: userDTO(user), blocked });
  } catch (error) {
    return handleError(error);
  }
}
