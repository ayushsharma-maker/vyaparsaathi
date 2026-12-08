import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "VyaparSaathi — AI order desk for distributors", template: "%s · VyaparSaathi" },
  description: "Turn WhatsApp orders, voice notes and PDFs into checked quotations. Inventory, customers, GST quotations and reports for building-material distributors.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#f3f4f9" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={jakarta.variable}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
