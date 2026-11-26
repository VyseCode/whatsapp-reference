import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getBlockedUsers, getContactsPage } from "@/lib/queries";
import { ContactsView } from "@/components/ContactsView";

export default async function ContactsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  await connectDB();
  const [contacts, blocked] = await Promise.all([
    getContactsPage(session.userId, { limit: 50 }),
    getBlockedUsers(session.userId),
  ]);
  return (
    <ContactsView
      initialContacts={contacts.items}
      initialCursor={contacts.nextCursor}
      initialBlocked={blocked}
    />
  );
}
