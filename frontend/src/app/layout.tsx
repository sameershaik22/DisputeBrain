import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DisputeBrain | Enterprise Chargeback & Risk Intelligence",
  description:
    "Production-grade chargeback forensics, Hindsight memory intelligence, independent critic verification, and approval governance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F6F8FA] text-[#0A2540] antialiased selection:bg-[#DBEAFE] selection:text-[#1E3A8A]">
        {children}
      </body>
    </html>
  );
}
