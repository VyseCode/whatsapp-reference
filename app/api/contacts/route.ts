import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";
import { Contact } from "@/models/Contact";
import { User } from "@/models/User";
import { getContactsPage } from "@/lib/queries";
import { userDTO } from "@/lib/serialize";

const schema = z.object({
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
  label: z.string().trim().max(60).optional(),
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { limit, cursor } = parsePagination(request.url, 20);
    const q = new URL(request.url).searchParams.get("q") ?? undefined;
    await connectDB();
    return ok(await getContactsPage(session.userId, { limit, cursor, q }));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const body = schema.parse(await readJson(request));
    if (body.userId === session.userId) return fail("You cannot add yourself", 400);
    await connectDB();

    if (!(await User.exists({ _id: body.userId }))) {
      return fail("That user does not exist", 404);
    }
    if (
      await Block.exists({
        $or: [
          { owner: session.userId, blocked: body.userId },
          { owner: body.userId, blocked: session.userId },
        ],
      })
    ) {
      return fail("You cannot add a blocked user as a contact", 403);
    }

    const contact = await Contact.create({
      owner: session.userId,
      contact: body.userId,
      label: body.label ?? "",
    });
    const user = await User.findById(body.userId)
      .select("name phone color about lastSeen")
      .lean();
    return ok(
      {
        id: contact._id.toString(),
        label: body.label || user?.name || "Contact",
        user: userDTO({
          _id: { toString: () => body.userId },
          name: user?.name ?? "Unknown",
          phone: user?.phone ?? "",
          color: user?.color ?? "#147d63",
          about: user?.about ?? "",
          lastSeen: user?.lastSeen ?? new Date(),
        }),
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
      return fail("That person is already a contact", 409);
    }
    return handleError(error);
  }
}
