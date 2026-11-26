import { Types } from "mongoose";
import { Block } from "@/models/Block";
import { Chat } from "@/models/Chat";
import { Media } from "@/models/Media";
import { Message, type MessageKind } from "@/models/Message";

export type SendInput = {
  chatId: string;
  sender: string;
  kind: MessageKind;
  text: string;
  mediaId: string;
  replyTo?: string | null;
  forwardFrom?: string | null;
};

export type SendGate = {
  ok: boolean;
  error?: string;
  status?: number;
  participants?: Types.ObjectId[];
};

export async function canSend(chatId: string, userId: string): Promise<SendGate> {
  if (!Types.ObjectId.isValid(chatId)) {
    return { ok: false, error: "Invalid chat id", status: 400 };
  }
  const chat = await Chat.findOne({ _id: chatId, participants: userId })
    .select("participants")
    .lean();
  if (!chat) return { ok: false, error: "Chat not found", status: 404 };

  const others = chat.participants.filter(
    (id) => id.toString() !== userId,
  );
  if (others.length === 0) {
    return { ok: false, error: "A chat needs at least one other member", status: 400 };
  }
  const blocked = await Block.countDocuments({
    $or: [
      { owner: userId, blocked: { $in: others } },
      { owner: { $in: others }, blocked: userId },
    ],
  });
  if (blocked > 0) {
    return { ok: false, error: "You cannot send to a blocked user", status: 403 };
  }
  return { ok: true, participants: chat.participants };
}

export async function insertMessage(input: SendInput) {
  const message = await Message.create({
    chat: input.chatId,
    sender: input.sender,
    kind: input.kind,
    text: input.text,
    mediaId: input.mediaId,
    replyTo: input.replyTo ?? null,
    forwardFrom: input.forwardFrom ?? null,
    editedAt: null,
    deletedFor: [],
    deletedForEveryone: false,
    deletedAt: null,
    status: "sent",
    deliveredTo: [],
    readBy: [],
    readCount: 0,
  });

  const preview =
    input.kind === "image" ? "Photo" : input.text.slice(0, 120);
  await Chat.updateOne(
    {
      _id: input.chatId,
      $or: [
        { lastMessageAt: { $lte: message.createdAt } },
        { lastMessageAt: { $exists: false } },
      ],
    },
    {
      $set: {
        lastMessageAt: message.createdAt,
        lastMessagePreview: preview || "Message",
      },
    },
  );
  return message;
}

export async function validateMedia(
  mediaId: string,
  owner: string,
): Promise<{ ok: boolean; error?: string; status?: number }> {
  if (!Types.ObjectId.isValid(mediaId)) {
    return { ok: false, error: "Invalid image", status: 400 };
  }
  const media = await Media.findOne({ _id: mediaId, owner })
    .select("mime size")
    .lean();
  if (!media) return { ok: false, error: "Image not found", status: 404 };
  if (!media.mime.startsWith("image/")) {
    return { ok: false, error: "Only images can be sent", status: 415 };
  }
  return { ok: true };
}
