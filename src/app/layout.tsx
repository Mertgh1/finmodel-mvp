import type { Metadata } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { LocaleSync } from "@/i18n/LocaleSync";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const plexArabic = IBM_Plex_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "QimahLabs — Financial models for founders and investors",
  description:
    "QimahLabs turns your business logic into a live, investor-ready financial model: revenue drivers, costs, payroll and assets by business unit, monthly and annual statements, a cash monitor and a fully live Excel export. Arabic and English.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" className={`${geistSans.variable} ${geistMono.variable} ${plexArabic.variable} h-full antialiased`}>
      <body className="min-h-full">
        <LocaleSync />
        {children}
      </body>
    </html>
  );
}
