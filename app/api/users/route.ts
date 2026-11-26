import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { searchUsers } from "@/lib/queries";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { limit } = parsePagination(request.url, 20);
    const q = new URL(request.url).searchParams.get("q") ?? "";
    await connectDB();
    return ok({ items: await searchUsers(session.userId, q, Math.min(limit, 50)) });
  } catch (error) {
    return handleError(error);
  }
}
