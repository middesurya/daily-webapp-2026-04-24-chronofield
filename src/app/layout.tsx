import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Chronofield — Neuro-Circadian Intelligence",
  description:
    "Scientific daily operating system powered by the Forger-Jewett-Kronauer circadian model, Borbely Two-Process alertness prediction, and computational chronobiology.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex">
        <Navigation />
        <main className="flex-1 ml-0 lg:ml-64 min-h-screen pt-14 lg:pt-0">{children}</main>
      </body>
    </html>
  );
}
