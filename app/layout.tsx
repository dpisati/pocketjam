import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./landscape.css";
import "./theme.css";
export const metadata = {
  title: "PocketJam",
  description: "Afinador de cavaquinho e violão com metrônomo para estudar música",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/180.png", icon: "/192.png" },
  appleWebApp: { capable: true, title: "PocketJam" },
};
export const viewport = { themeColor: "#101418", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
