import { splash } from "./splash";
import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./landscape.css";
import "./theme.css";
export const metadata = {
  metadataBase: new URL("https://music.pisati.dev"),
  title: "PocketJam | Tuner, cavaquinho chords and songbook",
  description:
    "Tune your cavaquinho or guitar, practise 92 exercises, and play along with a metronome, samba backing tracks and an auto-scrolling songbook.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://music.pisati.dev/",
    siteName: "PocketJam",
    locale: "en_US",
    title: "PocketJam • In tune? Let’s play.",
    description:
      "Tune up, practise chord changes and play along with a scrolling songbook.",
    images: [
      {
        url: "/share.png?v=42",
        width: 1200,
        height: 630,
        alt: "PocketJam • Cavaquinho tuner and scrolling songbook",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PocketJam",
    description: "Five practice tools, including a songbook with adjustable auto-scroll.",
    images: ["/share.png?v=42"],
  },
  manifest: "/manifest.webmanifest",
  icons: {
    apple: "/180.png",
    icon: [
      { url: "/32.png", sizes: "32x32", type: "image/png" },
      { url: "/192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  appleWebApp: { startupImage: splash, capable: true, title: "PocketJam" },
};
export const viewport = { themeColor: "#101418", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
