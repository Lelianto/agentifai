import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AgentifAI — Agent Observability",
  description:
    "Inspect every prompt, model call, memory retrieval, tool invocation, token, and millisecond.",
  applicationName: "AgentifAI",
  keywords: ["AI agents", "observability", "OpenTelemetry", "developer tools"],
  openGraph: {
    title: "AgentifAI — DevTools for AI Agents",
    description: "OpenTelemetry & DevTools for AI Agents.",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1792,
        height: 922,
        alt: "AgentifAI execution waterfall",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AgentifAI — DevTools for AI Agents",
    description: "OpenTelemetry & DevTools for AI Agents.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
