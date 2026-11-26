import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

const schema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  about: z.string().trim().max(240).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Choose a valid hex colour")
    .optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    await connectDB();
    const user = await User.findById(session.userId)
      .select("name email phone color about lastSeen")
      .lean();
    if (!user) return fail("Account not found", 404);
    return ok({ user: { ...user, id: user._id.toString(), online: Date.now() - user.lastSeen.getTime() < 60000 } });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const body = schema.parse(await readJson(request));
    await connectDB();
    const result = await User.updateOne({ _id: session.userId }, { $set: body });
    if (result.matchedCount === 0) return fail("Account not found", 404);
    const user = await User.findById(session.userId)
      .select("name email phone color about lastSeen")
      .lean();
    return ok({
      user: {
        id: user?._id.toString(),
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        color: user?.color,
        about: user?.about,
        lastSeen: user?.lastSeen.toISOString(),
        online: user ? Date.now() - user.lastSeen.getTime() < 60000 : false,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
