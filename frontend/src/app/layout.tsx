import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DisputeBrain | Self-Learning Chargeback Defense via Hindsight Memory",
  description:
    "Autonomous friendly-fraud and chargeback defense engine powered by Hindsight Memory Banks, Mental Models, and Directives.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
        {children}
      </body>
    </html>
  );
}
