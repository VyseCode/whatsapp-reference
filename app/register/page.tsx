import { AuthForm } from "@/components/AuthForm";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function RegisterPage() {
  if (await getSession()) redirect("/chats");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <AuthForm mode="register" />
    </main>
  );
}
