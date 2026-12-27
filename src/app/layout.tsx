import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GuestLoop Hospitality Solutions | Turning One-Time Guests Into Lifelong Customers",
  description:
    "Self-hosted hospitality CRM, automated guest retention workflows, direct booking enquiry management, loyalty club, and POPIA-compliant communications for South African guesthouses, boutique hotels, B&Bs, and lodges.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ivory-50 text-karoo-900 antialiased">
        {children}
      </body>
    </html>
  );
}
