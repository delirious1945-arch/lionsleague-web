import type { Metadata } from "next";
import { Geist, Geist_Mono, DM_Sans, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import { Suspense } from "react";
import "./globals.css";
import "./ranking-v3.css";
import RankingShell from "@/components/RankingShell";
import LandingPage from "@/components/LandingPage";
import { getAvailableSeasons } from "@/lib/data";
import { UserSession, parseUserSession } from "@/lib/session";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://lionsweyhausen.vercel.app"),
  title: "Lions Weyhausen | SC Weyhausen Dartsport",
  description:
    "Offizielles Ranglisten- und Leistungsdiagnostik-Portal des SC Weyhausen von 1921 e.V. Sparte Dartsport",
  alternates: {
    canonical: "https://lionsweyhausen.vercel.app",
  },
  openGraph: {
    title: "Lions Weyhausen | SC Weyhausen Dartsport",
    description:
      "Offizielles Ranglisten- und Leistungsdiagnostik-Portal des SC Weyhausen von 1921 e.V. Sparte Dartsport",
    url: "https://lionsweyhausen.vercel.app",
    siteName: "Lions Weyhausen",
    locale: "de_DE",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("lions_session");
  const user: UserSession | null = parseUserSession(sessionCookie?.value);

  const isAuthenticated = Boolean(user && user.name);
  const seasons = isAuthenticated ? await getAvailableSeasons() : ["2026/2027"];

  const themeCookie = cookieStore.get("lions_theme")?.value;
  const isLight = themeCookie === "light";

  return (
    <html
      lang="de"
      className={`${geistSans.variable} ${geistMono.variable} ${dmSans.variable} ${manrope.variable} h-full antialiased ${isLight ? "theme-light" : ""}`}
      data-theme={isLight ? "light" : "dark"}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var t = localStorage.getItem('lions_theme');
                if (t === 'light') {
                  document.documentElement.classList.add('theme-light');
                  document.documentElement.setAttribute('data-theme', 'light');
                } else if (t === 'dark') {
                  document.documentElement.classList.remove('theme-light');
                  document.documentElement.setAttribute('data-theme', 'dark');
                }
                var ui = localStorage.getItem('lions_show_ui_labels');
                if (ui === 'true') {
                  document.documentElement.classList.add('show-ui-labels');
                }
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#050811] text-slate-100 max-w-[100vw] overflow-x-hidden">
        {!isAuthenticated ? (
          <LandingPage />
        ) : (
          <Suspense fallback={<div className="min-h-screen bg-[#080c14]" />}>
            <RankingShell user={user} seasons={seasons}>
              {children}
            </RankingShell>
          </Suspense>
        )}
      </body>
    </html>
  );
}
