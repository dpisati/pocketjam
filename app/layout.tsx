import { splash } from "./splash";
import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./landscape.css";
import "./theme.css";
export const metadata = {
  metadataBase: new URL("https://music.pisati.dev"),
  title: "PocketJam | Tuner, metronome and cavaquinho chords",
  description:
    "Tune your cavaquinho or guitar, use a metronome and look up chords offline. Find samba backing tracks on YouTube.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://music.pisati.dev/",
    siteName: "PocketJam",
    locale: "en_US",
    title: "PocketJam • In tune? Let’s play.",
    description:
      "Tuner, metronome, chord diagrams and links to samba backing tracks on YouTube.",
    images: [
      {
        url: "/share.png?v=31",
        width: 1200,
        height: 630,
        alt: "PocketJam • Cavaquinho tuner",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PocketJam",
    description: "Four music practice tools for your phone.",
    images: ["/share.png?v=31"],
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
