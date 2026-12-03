import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { getAppBaseUrl } from "@/types/profile";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getAppBaseUrl()),
  title: {
    default: "Buildemics Student Directory | Research, Projects & Skills",
    template: "%s | Buildemics Student Directory",
  },
  description:
    "An optional, consent-controlled directory where students can share research projects, skills, and work from their Buildemics journey.",
  openGraph: {
    title: "Buildemics Student Directory",
    description:
      "Discover student profiles and the research, projects, and skills students choose to share on Buildemics.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-chalk text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
