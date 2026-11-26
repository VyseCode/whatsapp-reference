export type UserDTO = {
  id: string;
  name: string;
  phone: string;
  color: string;
  about: string;
  lastSeen: string;
  online: boolean;
};

export type ContactDTO = {
  id: string;
  label: string;
  user: UserDTO;
};

export type ChatDTO = {
  id: string;
  type: "direct" | "group";
  name: string;
  description: string;
  iconId: string;
  participants: UserDTO[];
  adminIds: string[];
  isAdmin: boolean;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  archived: boolean;
  otherUser: UserDTO | null;
};

export type ReactionGroupDTO = {
  emoji: string;
  count: number;
  mine: boolean;
};

export type ReplyPreviewDTO = {
  id: string;
  senderName: string;
  text: string;
  deleted: boolean;
};

export type MessageDTO = {
  id: string;
  chatId: string;
  sender: UserDTO | null;
  mine: boolean;
  kind: "text" | "image" | "system";
  text: string;
  mediaId: string;
  replyTo: ReplyPreviewDTO | null;
  forwarded: boolean;
  editedAt: string | null;
  deletedForEveryone: boolean;
  deletedAt: string | null;
  status: "sent" | "delivered" | "read";
  readCount: number;
  reactions: ReactionGroupDTO[];
  createdAt: string;
};

export type StoryDTO = {
  id: string;
  owner: UserDTO;
  kind: "text" | "image";
  text: string;
  mediaId: string;
  createdAt: string;
  expiresAt: string;
  viewCount: number;
  viewedByMe: boolean;
  mine: boolean;
};

export type PresenceDTO = {
  userId: string;
  online: boolean;
  lastSeen: string;
  typingIn: string | null;
};

export type PageResult<T> = {
  items: T[];
  nextCursor: string | null;
};

export type ReportDTO = {
  chats: number;
  groups: number;
  messagesSent: number;
  messagesReceived: number;
  unreadMessages: number;
  storiesActive: number;
  storiesViewed: number;
  contacts: number;
  blocked: number;
  busiestChat: { id: string; name: string; messages: number } | null;
};
