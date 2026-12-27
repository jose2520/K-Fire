import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Public_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "K-Fire — Harmonized MODIS + VIIRS burning calendar",
  description:
    "Did the fire change, or the satellite? A harmonized month-by-year calendar of fire activity from MODIS and VIIRS hot spots.",
  other: {
    google: "notranslate",
  },
  icons: {
    icon: "/logok-fire.png",
    shortcut: "/logok-fire.png",
    apple: "/logok-fire.png",
  },
};

export const viewport: Viewport = { themeColor: "#020714", colorScheme: "dark light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      translate="no"
      data-theme="dark"
      suppressHydrationWarning
      className={`dark notranslate ${publicSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
