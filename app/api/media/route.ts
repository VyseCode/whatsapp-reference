import { Types } from "mongoose";
import { getSession } from "@/lib/auth";
import { clientKey, fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Media } from "@/models/Media";
import { rateLimit } from "@/lib/rate-limit";
import {
  ALLOWED_MIME,
  MAX_MEDIA_BYTES,
  mediaAdapter,
  sniffImage,
} from "@/lib/media-adapter";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    if (!(await rateLimit(`media:${clientKey(request)}`, 30, 15 * 60 * 1000))) {
      return fail("Upload limit reached. Try again later.", 429);
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Attach an image file", 400);
    if (file.size === 0) return fail("That file is empty", 400);
    if (file.size > MAX_MEDIA_BYTES) return fail("Images must be 5 MB or smaller", 413);
    if (!ALLOWED_MIME.has(file.type)) return fail("Use a PNG, JPEG, WebP or GIF image", 415);

    const bytes = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffImage(bytes);
    if (!sniffed || sniffed !== file.type) {
      return fail("The file contents do not match its image type", 415);
    }

    await connectDB();
    const idemKey = (request.headers.get("idempotency-key") ?? "").trim().slice(0, 100);
    if (idemKey) {
      const existing = await Media.findOne({ owner: session.userId, idemKey })
        .select("_id filename mime size")
        .lean();
      if (existing) {
        return ok({
          id: existing._id.toString(),
          filename: existing.filename,
          mime: existing.mime,
          size: existing.size,
          reused: true,
        });
      }
    }

    const id = new Types.ObjectId().toString();
    const location = await mediaAdapter.put(id, bytes);
    try {
      const media = await Media.create({
        owner: session.userId,
        filename: file.name.slice(0, 200) || "image",
        mime: file.type,
        size: bytes.length,
        path: location,
        idemKey,
      });
      return ok(
        {
          id: media._id.toString(),
          filename: media.filename,
          mime: media.mime,
          size: media.size,
          reused: false,
        },
        201,
      );
    } catch (error) {
      await mediaAdapter.remove(location);
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
