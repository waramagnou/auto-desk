import "@fontsource-variable/inter";
import "./globals.css";

export const metadata = {
  title: {
    default: "AutoDesk | Gestion d'auto-école",
    template: "%s | AutoDesk",
  },
  description:
    "AutoDesk centralise la gestion administrative et le suivi pédagogique de votre auto-école.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
