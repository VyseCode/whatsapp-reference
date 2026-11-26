import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { clientKey, fail, handleError, ok, readJson } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or phone"),
  password: z.string().min(1, "Enter your password"),
});

export async function POST(request: Request) {
  try {
    if (!(await rateLimit(`login:${clientKey(request)}`, 15, 15 * 60 * 1000))) {
      return fail("Too many sign-in attempts. Try again in a few minutes.", 429);
    }

    const body = schema.parse(await readJson(request));
    await connectDB();

    const identifier = body.identifier.toLowerCase();
    const user = await User.findOne({
      $or: [{ email: identifier }, { phone: body.identifier }],
    })
      .select("+password")
      .lean();

    if (!user || !(await bcrypt.compare(body.password, user.password))) {
      return fail("Incorrect email/phone or password", 401);
    }

    await User.updateOne({ _id: user._id }, { $set: { lastSeen: new Date() } });
    const token = await signSession({ userId: user._id.toString(), email: user.email });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());

    return ok({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        color: user.color,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
