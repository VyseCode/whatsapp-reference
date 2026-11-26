import { Types } from "mongoose";
import { Block } from "@/models/Block";
import { Chat } from "@/models/Chat";
import { Contact } from "@/models/Contact";
import { Message } from "@/models/Message";
import { Reaction } from "@/models/Reaction";
import { Story } from "@/models/Story";
import { StoryView } from "@/models/StoryView";
import { User } from "@/models/User";
import { isOnline, userDTO, type LeanUser } from "@/lib/serialize";
import type {
  ChatDTO,
  ContactDTO,
  MessageDTO,
  PageResult,
  PresenceDTO,
  ReactionGroupDTO,
  ReportDTO,
  StoryDTO,
  UserDTO,
} from "@/lib/types";

const MAX_BATCH = 1000;

function oid(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

function validIds(ids: string[]): Types.ObjectId[] {
  return Array.from(new Set(ids))
    .filter((id) => Types.ObjectId.isValid(id))
    .slice(0, MAX_BATCH)
    .map((id) => oid(id));
}

export async function blockedUserIds(viewerId: string): Promise<Set<string>> {
  const docs = await Block.find({
    $or: [{ owner: viewerId }, { blocked: viewerId }],
  })
    .select("owner blocked")
    .lean();
  const result = new Set<string>();
  for (const doc of docs) {
    const owner = doc.owner.toString();
    const blocked = doc.blocked.toString();
    result.add(owner === viewerId ? blocked : owner);
  }
  return result;
}

export async function getBlockedUsers(viewerId: string): Promise<UserDTO[]> {
  const docs = await Block.find({ owner: viewerId })
    .select("blocked")
    .sort({ _id: -1 })
    .limit(100)
    .lean();
  const users = await usersById(docs.map((doc) => doc.blocked.toString()));
  return docs.flatMap((doc) => {
    const user = users.get(doc.blocked.toString());
    return user ? [userDTO(user)] : [];
  });
}

export async function usersById(
  ids: string[],
  select = "name phone color about lastSeen",
): Promise<Map<string, LeanUser>> {
  const map = new Map<string, LeanUser>();
  const objectIds = validIds(ids);
  if (objectIds.length === 0) return map;
  const docs = (await User.find({ _id: { $in: objectIds } })
    .select(select)
    .lean()) as unknown as LeanUser[];
  for (const doc of docs) map.set(doc._id.toString(), doc);
  return map;
}

export async function searchUsers(
  viewerId: string,
  query: string,
  limit: number,
): Promise<UserDTO[]> {
  const blocked = await blockedUserIds(viewerId);
  const term = query.trim();
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter: Record<string, unknown> = {
    _id: { $ne: oid(viewerId) },
  };
  if (blocked.size) filter._id = { $ne: oid(viewerId), $nin: [...blocked].map(oid) };
  if (escaped) {
    filter.$or = [
      { name: new RegExp(escaped, "i") },
      { phone: new RegExp(escaped, "i") },
    ];
  }
  const docs = (await User.find(filter)
    .select("name phone color about lastSeen")
    .sort({ name: 1 })
    .limit(Math.min(limit, 100))
    .lean()) as unknown as LeanUser[];
  return docs.map(userDTO);
}

export async function getContactsPage(
  viewerId: string,
  options: { cursor?: string; limit: number; q?: string },
): Promise<PageResult<ContactDTO>> {
  const blocked = await blockedUserIds(viewerId);
  const filter: Record<string, unknown> = { owner: viewerId };
  if (blocked.size) filter.contact = { $nin: [...blocked].map(oid) };
  if (options.cursor && Types.ObjectId.isValid(options.cursor)) {
    filter._id = { $lt: oid(options.cursor) };
  }

  let userIds: Types.ObjectId[] | null = null;
  if (options.q?.trim()) {
    const escaped = options.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const docs = (await User.find({
      $or: [
        { name: new RegExp(escaped, "i") },
        { phone: new RegExp(escaped, "i") },
      ],
    })
      .select("_id")
      .limit(100)
      .lean()) as unknown as Array<{ _id: Types.ObjectId }>;
    userIds = docs.map((doc) => doc._id);
    if (userIds.length === 0) return { items: [], nextCursor: null };
    filter.contact = { $in: userIds };
  }

  const docs = await Contact.find(filter)
    .sort({ _id: -1 })
    .limit(options.limit + 1)
    .lean();
  const hasMore = docs.length > options.limit;
  const page = docs.slice(0, options.limit);
  const users = await usersById(page.map((doc) => doc.contact.toString()));

  return {
    items: page.flatMap((doc) => {
      const user = users.get(doc.contact.toString());
      if (!user) return [];
      return [
        {
          id: doc._id.toString(),
          label: doc.label || user.name,
          user: userDTO(user),
        },
      ];
    }),
    nextCursor: hasMore ? page[page.length - 1]._id.toString() : null,
  };
}

async function unreadCounts(
  viewerId: string,
  chatIds: Types.ObjectId[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (chatIds.length === 0) return counts;
  const rows = await Message.aggregate<{ _id: Types.ObjectId; count: number }>([
    {
      $match: {
        chat: { $in: chatIds },
        sender: { $ne: oid(viewerId) },
        deletedFor: { $ne: oid(viewerId) },
        readBy: { $ne: oid(viewerId) },
        deletedForEveryone: false,
      },
    },
    { $group: { _id: "$chat", count: { $sum: 1 } } },
  ]);
  for (const row of rows) counts.set(row._id.toString(), row.count);
  return counts;
}

async function toChatDTOs(
  chats: Array<Record<string, unknown> & { _id: Types.ObjectId }>,
  viewerId: string,
): Promise<ChatDTO[]> {
  const participantIds = new Set<string>();
  for (const chat of chats) {
    for (const id of chat.participants as Types.ObjectId[]) {
      participantIds.add(id.toString());
    }
  }
  const users = await usersById([...participantIds]);
  const unread = await unreadCounts(
    viewerId,
    chats.map((chat) => chat._id),
  );
  const viewerOid = oid(viewerId);

  return chats.map((chat) => {
    const participants = (chat.participants as Types.ObjectId[])
      .map((id) => users.get(id.toString()))
      .filter((user): user is LeanUser => Boolean(user));
    const other =
      chat.type === "direct"
        ? participants.find((user) => user._id.toString() !== viewerId) ?? null
        : null;
    const name =
      chat.type === "group"
        ? (chat.name as string)
        : other?.name ?? "Unknown contact";
    return {
      id: chat._id.toString(),
      type: chat.type as "direct" | "group",
      name,
      description: (chat.description as string) ?? "",
      iconId: (chat.iconId as string) ?? "",
      participants: participants.map(userDTO),
      adminIds: ((chat.admins as Types.ObjectId[]) ?? []).map((id) => id.toString()),
      isAdmin: ((chat.admins as Types.ObjectId[]) ?? []).some((id) =>
        id.equals(viewerOid),
      ),
      unreadCount: unread.get(chat._id.toString()) ?? 0,
      lastMessageAt: (chat.lastMessageAt as Date).toISOString(),
      lastMessagePreview: (chat.lastMessagePreview as string) || "No messages yet",
      archived: ((chat.archivedBy as Types.ObjectId[]) ?? []).some((id) =>
        id.equals(viewerOid),
      ),
      otherUser: other ? userDTO(other) : null,
    };
  });
}

export async function getChatsPage(
  viewerId: string,
  options: { cursor?: string; limit: number; q?: string; archived?: boolean },
): Promise<PageResult<ChatDTO>> {
  const filter: Record<string, unknown> = { participants: viewerId };
  if (options.archived) {
    filter.archivedBy = viewerId;
  } else {
    filter.archivedBy = { $ne: viewerId };
  }

  const and: Record<string, unknown>[] = [];
  if (options.q?.trim()) {
    const term = options.q.trim().replace(/"/g, '\\"');
    const [matchingChats, matchingUsers] = await Promise.all([
      Chat.find({ $text: { $search: term }, participants: viewerId })
        .select("_id")
        .limit(100)
        .lean(),
      User.find({ $text: { $search: term } }).select("_id").limit(100).lean(),
    ]);
    and.push({
      $or: [
        { _id: { $in: matchingChats.map((doc) => doc._id) } },
        { participants: { $in: matchingUsers.map((doc) => doc._id) } },
      ],
    });
  }

  if (options.cursor && Types.ObjectId.isValid(options.cursor)) {
    const cursorChat = await Chat.findById(options.cursor)
      .select("lastMessageAt")
      .lean();
    if (cursorChat) {
      and.push({
        $or: [
          { lastMessageAt: { $lt: cursorChat.lastMessageAt } },
          {
            lastMessageAt: cursorChat.lastMessageAt,
            _id: { $lt: oid(options.cursor) },
          },
        ],
      });
    }
  }
  if (and.length) filter.$and = and;

  const docs = (await Chat.find(filter)
    .sort({ lastMessageAt: -1, _id: -1 })
    .limit(options.limit + 1)
    .lean()) as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>;
  const hasMore = docs.length > options.limit;
  const page = docs.slice(0, options.limit);
  return {
    items: await toChatDTOs(page, viewerId),
    nextCursor: hasMore ? page[page.length - 1]._id.toString() : null,
  };
}

export async function getChat(
  chatId: string,
  viewerId: string,
): Promise<ChatDTO | null> {
  if (!Types.ObjectId.isValid(chatId)) return null;
  const chat = (await Chat.findOne({ _id: chatId, participants: viewerId })
    .lean()) as unknown as Record<string, unknown> & { _id: Types.ObjectId };
  if (!chat) return null;
  return (await toChatDTOs([chat], viewerId))[0] ?? null;
}

export async function isChatMember(
  chatId: string,
  userId: string,
): Promise<boolean> {
  if (!Types.ObjectId.isValid(chatId)) return false;
  return Boolean(await Chat.exists({ _id: chatId, participants: userId }));
}

export async function getMessagesPage(
  chatId: string,
  viewerId: string,
  options: { cursor?: string; limit: number; q?: string },
): Promise<PageResult<MessageDTO>> {
  const filter: Record<string, unknown> = {
    chat: chatId,
    deletedFor: { $ne: viewerId },
  };
  if (options.cursor && Types.ObjectId.isValid(options.cursor)) {
    filter._id = { $lt: oid(options.cursor) };
  }
  if (options.q?.trim()) {
    const term = options.q.trim().replace(/"/g, '\\"');
    filter.$text = { $search: term };
  }

  const docs = (await Message.find(filter)
    .sort({ _id: -1 })
    .limit(options.limit + 1)
    .lean()) as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>;
  const hasMore = docs.length > options.limit;
  const page = docs.slice(0, options.limit).reverse();

  const senderIds = page.map((doc) => (doc.sender as Types.ObjectId).toString());
  const replyIds = page
    .map((doc) => (doc.replyTo as Types.ObjectId | null)?.toString() ?? "")
    .filter(Boolean);
  const messageIds = page.map((doc) => doc._id);

  const [users, replies, reactions] = await Promise.all([
    usersById(senderIds),
    replyIds.length
      ? (Message.find({ _id: { $in: validIds(replyIds) } })
          .select("sender text deletedForEveryone")
          .lean() as unknown as Promise<
          Array<{
            _id: Types.ObjectId;
            sender: Types.ObjectId;
            text: string;
            deletedForEveryone: boolean;
          }>
        >)
      : Promise.resolve([]),
    messageIds.length
      ? (Reaction.find({ message: { $in: messageIds } })
          .select("message user emoji")
          .lean() as unknown as Promise<
          Array<{
            message: Types.ObjectId;
            user: Types.ObjectId;
            emoji: string;
          }>
        >)
      : Promise.resolve([]),
  ]);

  const replyMap = new Map(replies.map((reply) => [reply._id.toString(), reply]));
  const reactionMap = new Map<string, ReactionGroupDTO[]>();
  for (const reaction of reactions) {
    const key = reaction.message.toString();
    const groups = reactionMap.get(key) ?? [];
    let group = groups.find((item) => item.emoji === reaction.emoji);
    if (!group) {
      group = {
        emoji: reaction.emoji,
        count: 0,
        mine: reaction.user.toString() === viewerId,
      };
      groups.push(group);
      reactionMap.set(key, groups);
    }
    group.count += 1;
    if (reaction.user.toString() === viewerId) group.mine = true;
  }
  const viewerOid = oid(viewerId);

  const items = page.map((doc): MessageDTO => {
    const sender = users.get((doc.sender as Types.ObjectId).toString()) ?? null;
    const tombstone = Boolean(doc.deletedForEveryone);
    const reply = doc.replyTo
      ? replyMap.get((doc.replyTo as Types.ObjectId).toString())
      : null;
    const replySender = reply
      ? users.get(reply.sender.toString())
      : null;
    return {
      id: doc._id.toString(),
      chatId: chatId,
      sender: sender ? userDTO(sender) : null,
      mine: (doc.sender as Types.ObjectId).equals(viewerOid),
      kind: (doc.kind as MessageDTO["kind"]) ?? "text",
      text: tombstone ? "This message was deleted" : (doc.text as string) ?? "",
      mediaId: tombstone ? "" : (doc.mediaId as string) ?? "",
      replyTo: reply
        ? {
            id: reply._id.toString(),
            senderName: replySender?.name ?? "Former member",
            text: reply.deletedForEveryone
              ? "This message was deleted"
              : reply.text,
            deleted: reply.deletedForEveryone,
          }
        : null,
      forwarded: Boolean(doc.forwardFrom),
      editedAt: doc.editedAt ? (doc.editedAt as Date).toISOString() : null,
      deletedForEveryone: tombstone,
      deletedAt: doc.deletedAt ? (doc.deletedAt as Date).toISOString() : null,
      status: (doc.status as MessageDTO["status"]) ?? "sent",
      readCount: (doc.readCount as number) ?? 0,
      reactions: tombstone ? [] : reactionMap.get(doc._id.toString()) ?? [],
      createdAt: (doc.createdAt as Date).toISOString(),
    };
  });

  return {
    items,
    nextCursor: hasMore ? page[0]._id.toString() : null,
  };
}

export async function getStoryFeed(
  viewerId: string,
  options: { cursor?: string; limit: number },
): Promise<PageResult<StoryDTO>> {
  const contacts = await Contact.find({ owner: viewerId })
    .select("contact")
    .limit(200)
    .lean();
  const ownerIds = [
    oid(viewerId),
    ...contacts.map((contact) => contact.contact),
  ];
  const blocked = await blockedUserIds(viewerId);
  const filter: Record<string, unknown> = {
    owner: { $in: ownerIds.filter((id) => !blocked.has(id.toString())) },
    expiresAt: { $gt: new Date() },
  };
  const and: Record<string, unknown>[] = [];
  if (options.cursor && Types.ObjectId.isValid(options.cursor)) {
    const cursorStory = await Story.findById(options.cursor)
      .select("expiresAt")
      .lean();
    if (cursorStory) {
      and.push({
        $or: [
          { expiresAt: { $gt: cursorStory.expiresAt } },
          { expiresAt: cursorStory.expiresAt, _id: { $gt: oid(options.cursor) } },
        ],
      });
    }
  }
  if (and.length) filter.$and = and;

  const docs = (await Story.find(filter)
    .sort({ expiresAt: 1, _id: 1 })
    .limit(options.limit + 1)
    .lean()) as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>;
  const hasMore = docs.length > options.limit;
  const page = docs.slice(0, options.limit);
  const users = await usersById(page.map((doc) => (doc.owner as Types.ObjectId).toString()));
  const views = page.length
    ? await StoryView.find({
        story: { $in: page.map((doc) => doc._id) },
        viewer: viewerId,
      })
        .select("story")
        .lean()
    : [];
  const viewed = new Set(views.map((view) => view.story.toString()));

  return {
    items: page.flatMap((doc) => {
      const owner = users.get((doc.owner as Types.ObjectId).toString());
      if (!owner) return [];
      return [
        {
          id: doc._id.toString(),
          owner: userDTO(owner),
          kind: doc.kind as "text" | "image",
          text: (doc.text as string) ?? "",
          mediaId: (doc.mediaId as string) ?? "",
          createdAt: (doc.createdAt as Date).toISOString(),
          expiresAt: (doc.expiresAt as Date).toISOString(),
          viewCount: (doc.viewCount as number) ?? 0,
          viewedByMe: viewed.has(doc._id.toString()),
          mine: (doc.owner as Types.ObjectId).toString() === viewerId,
        },
      ];
    }),
    nextCursor: hasMore ? page[page.length - 1]._id.toString() : null,
  };
}

export async function getMyStories(viewerId: string): Promise<StoryDTO[]> {
  const docs = (await Story.find({ owner: viewerId, expiresAt: { $gt: new Date() } })
    .sort({ expiresAt: 1 })
    .limit(100)
    .lean()) as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>;
  const me = await usersById([viewerId]);
  const owner = me.get(viewerId);
  if (!owner) return [];
  return docs.map((doc) => ({
    id: doc._id.toString(),
    owner: userDTO(owner),
    kind: doc.kind as "text" | "image",
    text: (doc.text as string) ?? "",
    mediaId: (doc.mediaId as string) ?? "",
    createdAt: (doc.createdAt as Date).toISOString(),
    expiresAt: (doc.expiresAt as Date).toISOString(),
    viewCount: (doc.viewCount as number) ?? 0,
    viewedByMe: true,
    mine: true,
  }));
}

export async function getChatPresence(
  chatId: string,
  viewerId: string,
): Promise<PresenceDTO[]> {
  const chat = (await Chat.findOne({ _id: chatId, participants: viewerId })
    .select("participants")
    .lean()) as unknown as { participants: Types.ObjectId[] } | null;
  if (!chat) return [];
  const docs = (await User.find({ _id: { $in: chat.participants } })
    .select("lastSeen typingIn")
    .lean()) as unknown as Array<{
    _id: Types.ObjectId;
    lastSeen: Date;
    typingIn?: string;
  }>;
  return docs.map((doc) => ({
    userId: doc._id.toString(),
    online: isOnline(doc.lastSeen),
    lastSeen: doc.lastSeen.toISOString(),
    typingIn: doc.typingIn ?? null,
  }));
}

export async function getReport(viewerId: string): Promise<ReportDTO> {
  const viewer = oid(viewerId);
  const unreadChatIds = (await Chat.find({ participants: viewer })
    .select("_id")
    .lean()) as unknown as Array<{ _id: Types.ObjectId }>;
  const [
    chats,
    groups,
    messagesSent,
    messagesReceived,
    storiesActive,
    storyViews,
    contacts,
    blocked,
    busiest,
  ] = await Promise.all([
    Chat.countDocuments({ participants: viewer }),
    Chat.countDocuments({ participants: viewer, type: "group" }),
    Message.countDocuments({ sender: viewer, deletedForEveryone: false }),
    Message.countDocuments({
      chat: { $in: unreadChatIds.map((doc) => doc._id) },
      sender: { $ne: viewer },
      deletedFor: { $ne: viewer },
    }),
    Story.countDocuments({ owner: viewer, expiresAt: { $gt: new Date() } }),
    StoryView.countDocuments({ viewer }),
    Contact.countDocuments({ owner: viewer }),
    Block.countDocuments({ owner: viewer }),
    Message.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { sender: viewer } },
      { $group: { _id: "$chat", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 },
    ]),
  ]);

  const unread = await unreadCounts(
    viewerId,
    unreadChatIds.map((doc) => doc._id),
  );
  const unreadMessages = [...unread.values()].reduce((sum, count) => sum + count, 0);

  let busiestChat: ReportDTO["busiestChat"] = null;
  if (busiest[0]) {
    const chat = await Chat.findById(busiest[0]._id).select("name type participants").lean();
    if (chat) {
      const other = chat.type === "direct"
        ? (chat.participants as Types.ObjectId[]).find((id) => !id.equals(viewer))
        : null;
      const otherUser = other
        ? (await usersById([other.toString()])).get(other.toString())
        : null;
      busiestChat = {
        id: chat._id.toString(),
        name: chat.type === "group" ? chat.name : otherUser?.name ?? "Direct chat",
        messages: busiest[0].count,
      };
    }
  }

  return {
    chats,
    groups,
    messagesSent,
    messagesReceived,
    unreadMessages,
    storiesActive,
    storiesViewed: storyViews,
    contacts,
    blocked,
    busiestChat,
  };
}
