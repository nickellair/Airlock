import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { resolveTheme } from "@/lib/theme";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "airlock Admin",
  description: "Order book, clients and catalogue for Acme Foods staff.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      /* Hardcoded while Light is the only theme. Reading a cookie here would
         make every route request-time under cacheComponents and cost us the
         prerendered shell — see lib/theme.ts before changing this. */
      data-theme={resolveTheme()}
      className={`${inter.variable} ${playfair.variable} h-full`}
    >
      <body className="min-h-full font-sans text-ink antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-card focus:px-4 focus:py-2 focus:shadow-soft"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
