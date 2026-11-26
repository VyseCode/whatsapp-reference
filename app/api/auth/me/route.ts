import { Types } from "mongoose";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    if (!Types.ObjectId.isValid(session.userId)) return fail("Invalid session", 401);

    await connectDB();
    const user = await User.findById(session.userId)
      .select("name email phone color about lastSeen")
      .lean();
    if (!user) return fail("Account not found", 401);

    return ok({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        color: user.color,
        about: user.about,
        lastSeen: user.lastSeen.toISOString(),
        online: Date.now() - user.lastSeen.getTime() < 60 * 1000,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
