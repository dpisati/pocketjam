import { splash } from "./splash";
import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./landscape.css";
import "./theme.css";
export const metadata = {
  metadataBase: new URL("https://music.pisati.dev"),
  title: "PocketJam | Afinador, metrônomo e acordes de cavaquinho",
  description:
    "Afine cavaquinho e violão, pratique com metrônomo e bases de samba e consulte acordes e cifras no celular. Funciona offline.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://music.pisati.dev/",
    siteName: "PocketJam",
    locale: "pt_BR",
    title: "PocketJam • Afinou? Bora tocar.",
    description:
      "Afinador, metrônomo, acordes, repertório e bases de samba no seu bolso.",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "PocketJam • Afinador de cavaquinho",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PocketJam",
    description: "Cinco ferramentas para praticar música no celular.",
    images: ["/share.png"],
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
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
