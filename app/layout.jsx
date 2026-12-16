
import { Inter } from "next/font/google";
import "./globals.css";

// Police principale de l'application
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Métadonnées générales de l'application
export const metadata = {
  title: {
    default: "Auto-école | Gestion administrative et pédagogique",
    template: "%s | Auto-école",
  },
  description:
    "Plateforme web intégrée de gestion administrative et de suivi pédagogique d'une auto-école.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
