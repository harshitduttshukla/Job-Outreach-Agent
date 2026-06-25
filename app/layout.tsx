import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Outreach Agent — AI-powered CRM",
  description:
    "Track job applications, analyze replies, schedule follow-ups, and generate personalized outreach emails with Claude AI.",
  openGraph: {
    title: "Job Outreach Agent",
    description: "AI-powered job application CRM. Zero friction, maximum signal.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
