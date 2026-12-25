import type { Metadata } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Twiggy Genie — Cravings, understood. Food, found.",
  description:
    "AI-powered food ordering platform powered by Gemini and real MCP tools with hard allergen & dietary safety guardrails.",
};

// Prevent flash of wrong theme before React hydrates
const THEME_INIT_SCRIPT = `
(function(){
  try {
    var m = localStorage.getItem('twiggy_genie_theme') || 'light';
    var r = m === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : m;
    document.documentElement.setAttribute('data-theme', r);
    document.documentElement.style.colorScheme = r === 'dark' ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${jakarta.variable} ${outfit.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans bg-ivory text-ink antialiased">
        <ThemeProvider>
          <AppProvider>{children}</AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
