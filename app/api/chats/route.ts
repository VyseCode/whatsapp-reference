import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Block } from "@/models/Block";
import { Chat } from "@/models/Chat";
import { User } from "@/models/User";
import { getChat, getChatsPage } from "@/lib/queries";

const schema = z
  .object({
    type: z.enum(["direct", "group"]),
    userId: z.string().optional(),
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(300).optional(),
    memberIds: z.array(z.string()).max(48).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "direct" && !value.userId) {
      ctx.addIssue({ code: "custom", message: "Choose a person to message" });
    }
    if (value.type === "group" && !value.name) {
      ctx.addIssue({ code: "custom", message: "Give the group a name" });
    }
    if (value.type === "group" && (value.memberIds?.length ?? 0) < 2) {
      ctx.addIssue({ code: "custom", message: "Add at least two other members" });
    }
  });

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { limit, cursor } = parsePagination(request.url, 20);
    const params = new URL(request.url).searchParams;
    const q = params.get("q") ?? undefined;
    const archived = params.get("archived") === "true";
    await connectDB();
    return ok(await getChatsPage(session.userId, { limit, cursor, q, archived }));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const body = schema.parse(await readJson(request));
    await connectDB();

    if (body.type === "direct") {
      const otherId = body.userId as string;
      if (!Types.ObjectId.isValid(otherId)) return fail("Invalid user id", 400);
      if (otherId === session.userId) return fail("You cannot message yourself", 400);
      if (!(await User.exists({ _id: otherId }))) return fail("That user does not exist", 404);
      if (
        await Block.exists({
          $or: [
            { owner: session.userId, blocked: otherId },
            { owner: otherId, blocked: session.userId },
          ],
        })
      ) {
        return fail("You cannot message a blocked user", 403);
      }

      const key = [session.userId, otherId].sort().join(":");
      const chat = await Chat.findOneAndUpdate(
        { key },
        {
          $setOnInsert: {
            type: "direct",
            participants: [session.userId, otherId],
            admins: [],
            key,
            createdBy: session.userId,
            lastMessageAt: new Date(),
            lastMessagePreview: "No messages yet",
          },
        },
        { upsert: true, returnDocument: "after" },
      ).lean();
      return ok(await getChat(chat._id.toString(), session.userId), 200);
    }

    const memberIds = Array.from(new Set(body.memberIds ?? []));
    if (memberIds.includes(session.userId)) {
      return fail("You are already a member", 400);
    }
    if (!memberIds.every((id) => Types.ObjectId.isValid(id))) {
      return fail("Invalid member id", 400);
    }
    const existingUsers = await User.countDocuments({ _id: { $in: memberIds } });
    if (existingUsers !== memberIds.length) return fail("One of those users does not exist", 404);
    const blockedCount = await Block.countDocuments({
      $or: [
        { owner: session.userId, blocked: { $in: memberIds } },
        { owner: { $in: memberIds }, blocked: session.userId },
      ],
    });
    if (blockedCount > 0) return fail("A member has blocked you or you blocked them", 403);

    const chat = await Chat.create({
      type: "group",
      participants: [session.userId, ...memberIds],
      admins: [session.userId],
      name: body.name,
      description: body.description ?? "",
      createdBy: session.userId,
      lastMessageAt: new Date(),
      lastMessagePreview: "No messages yet",
    });
    return ok(await getChat(chat._id.toString(), session.userId), 201);
  } catch (error) {
    return handleError(error);
  }
}
