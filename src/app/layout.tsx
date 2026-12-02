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
    "Public, searchable directory of Buildemics student researchers and builders — showcasing real research projects, technical skills, and verified Buildemics alumni.",
  openGraph: {
    title: "Buildemics Student Directory",
    description:
      "Discover school student researchers, PhD-mentored projects, and technical portfolios on Buildemics.",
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
