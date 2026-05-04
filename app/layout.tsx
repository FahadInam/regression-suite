import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QA Task Manager",
  description: "Collaborative QA task management across website modules."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
