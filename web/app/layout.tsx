import type { Metadata } from "next";
import "@fontsource/bangers";
import "@fontsource/cinzel/700.css";
import "@fontsource/cinzel/900.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/600.css";
import "@fontsource/rajdhani/700.css";
import "./globals.css";

const DESCRICAO =
  "O clássico jogo de cartas Presidente num mundo de fantasia anime. Jogue contra bots com 3 níveis de IA, direto no navegador.";

export const metadata: Metadata = {
  // Endereço público do site: usado para montar o link completo da imagem de prévia.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://president-henna.vercel.app"),
  title: "Presidente: Crônicas da Mesa",
  description: DESCRICAO,
  openGraph: {
    title: "Presidente: Crônicas da Mesa",
    description: DESCRICAO,
    siteName: "Presidente",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Presidente: Crônicas da Mesa",
    description: DESCRICAO,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
