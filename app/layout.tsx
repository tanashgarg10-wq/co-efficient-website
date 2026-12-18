import type { Metadata } from "next";
import "./globals.css";
import "./registration.css";
import "./member.css";
import "./planner.css";
import "./editorial.css";

export const metadata: Metadata = {
  title: "Co-efficient — Find your people. Learn together. Go further.",
  description: "Connect through shared interests, build a learning roadmap, and make steady progress with peer support. Your curiosity belongs at Co-efficient.",
  icons: {
    icon: "/co-efficient.svg",
    shortcut: "/co-efficient.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
