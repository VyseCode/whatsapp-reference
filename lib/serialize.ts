import type { UserDTO } from "@/lib/types";

export type LeanUser = {
  _id: { toString(): string };
  name: string;
  phone: string;
  color: string;
  about?: string;
  lastSeen: Date;
};

const ONLINE_WINDOW_MS = 60 * 1000;

export function userDTO(user: LeanUser): UserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    phone: user.phone,
    color: user.color,
    about: user.about ?? "",
    lastSeen: user.lastSeen.toISOString(),
    online: Date.now() - user.lastSeen.getTime() < ONLINE_WINDOW_MS,
  };
}

export function isOnline(lastSeen: Date): boolean {
  return Date.now() - lastSeen.getTime() < ONLINE_WINDOW_MS;
}
