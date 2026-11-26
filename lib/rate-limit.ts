import { connectDB } from "@/lib/db";
import { RateLimit } from "@/models/RateLimit";

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  await connectDB();
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);

  try {
    const record = await RateLimit.findOneAndUpdate(
      { key, windowStart },
      { $inc: { count: 1 } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    return (record?.count ?? 1) <= limit;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      const record = await RateLimit.findOne({ key, windowStart }).lean();
      return (record?.count ?? 1) <= limit;
    }
    throw error;
  }
}
