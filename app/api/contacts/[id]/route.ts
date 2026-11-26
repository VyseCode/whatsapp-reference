import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Contact } from "@/models/Contact";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid contact id"),
});
const patchSchema = z.object({
  label: z.string().trim().max(60),
});

type Context = RouteContext<"/api/contacts/[id]">;

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { label } = patchSchema.parse(await readJson(request));
    await connectDB();

    const result = await Contact.updateOne(
      { _id: id, owner: session.userId },
      { $set: { label } },
    );
    if (result.matchedCount === 0) return fail("Contact not found", 404);
    return ok({ id, label });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();

    const result = await Contact.deleteOne({ _id: id, owner: session.userId });
    if (result.deletedCount === 0) return fail("Contact not found", 404);
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
