import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

/**
 * Fonts are loaded ONLY here (server layout), so client components and
 * Vitest component tests never import `next/font/google`.
 */
const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fontDisplay = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Why Later?",
  description:
    "Why Later? is a calm anti-doomscroll rescue: one tap interrupts the scroll and turns it into a 5-minute micro-step.",
  manifest: "/manifest.json",
  applicationName: "Why Later?",
  icons: {
    icon: "/icon.svg",
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "Why Later?",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f3ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${fontSans.variable} ${fontDisplay.variable}`}>
        <div className="app-shell">{children}</div>
      </body>
    </html>
  );
}
