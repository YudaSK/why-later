import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Why Later?",
  description:
    "Why Later? is a calm anti-doomscroll rescue: one tap interrupts the scroll and turns it into a 5-minute micro-step.",
  manifest: "/manifest.json",
  applicationName: "Why Later?",
  appleWebApp: {
    capable: true,
    title: "Why Later?",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f5f0",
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
      <body>
        <div className="app-shell">{children}</div>
      </body>
    </html>
  );
}
