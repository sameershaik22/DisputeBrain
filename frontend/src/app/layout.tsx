import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DisputeBrain | Closed-Loop Chargeback Defense",
  description:
    "Institutional friendly-fraud and chargeback defense powered by Hindsight Memory, Independent Critic, and Band AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F8FA] text-[#111827] antialiased selection:bg-[#E0E7FF] selection:text-[#1E3A8A]">
        {children}
      </body>
    </html>
  );
}
