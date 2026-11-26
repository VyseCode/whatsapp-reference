import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { clientKey, fail, handleError, ok, readJson } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(20),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

const colors = ["#147d63", "#b0643d", "#395f9e", "#7a4f8f", "#a4473f", "#2f6f7c"];

export async function POST(request: Request) {
  try {
    if (!(await rateLimit(`register:${clientKey(request)}`, 10, 60 * 60 * 1000))) {
      return fail("Too many accounts created from this network. Try again later.", 429);
    }

    const body = schema.parse(await readJson(request));
    await connectDB();

    if (await User.exists({ $or: [{ email: body.email }, { phone: body.phone }] })) {
      return fail("An account with that email or phone already exists", 409);
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await User.create({
      name: body.name,
      email: body.email,
      phone: body.phone,
      password: passwordHash,
      color: colors[Math.floor(Math.abs(Math.random() * colors.length)) % colors.length],
    });

    const token = await signSession({ userId: user._id.toString(), email: user.email });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());

    return ok(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          color: user.color,
        },
      },
      201,
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return fail("An account with that email or phone already exists", 409);
    }
    return handleError(error);
  }
}
