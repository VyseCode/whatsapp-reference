import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Relay — private conversations",
  description: "A focused messaging workspace: chats, groups, stories and presence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
