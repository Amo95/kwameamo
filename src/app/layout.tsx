import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { WALL_SCALE_SCRIPT } from "@/lib/wall-scale";
import { getVisitorRegion, getBadgeText, type Region } from "@/lib/geo";

// Small uppercase labels, as in Swipe File.
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

// Runs before the first paint so dark mode never flashes light.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;
// Hides the streak intro before the first paint once it has played in this tab.
const introScript = `try{if(sessionStorage.getItem("streak-intro-seen"))document.documentElement.classList.add("intro-seen")}catch(e){}`;

function getRegionShortText(region: Region): string {
  switch (region) {
    case 'EU':
      return 'Open to EU';
    case 'US':
      return 'Open to US';
    case 'CA':
      return 'Open to Canada';
    case 'OTHER':
      return 'Open for jobs';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const region = await getVisitorRegion();
  const regionText = getBadgeText(region);
  const regionShortText = getRegionShortText(region);

  return {
    metadataBase: new URL('https://kwameamo.com'),
    title: 'James Kwame Amo - Backend Software Engineer',
    description: `Backend software engineer with 4+ years of experience in fintech and investment banking. ${regionText}.`,
    openGraph: {
      title: 'James Kwame Amo',
      description: `Backend Software Engineer | Fintech | Investment Banking | ${regionShortText}`,
      url: 'https://kwameamo.com',
      siteName: 'James Kwame Amo',
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: 'James Kwame Amo - Backend Software Engineer',
        },
      ],
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'James Kwame Amo',
      description: `Backend Software Engineer | Fintech | ${regionShortText}`,
      images: ['/og-image.png'],
    },
    keywords: [
      'backend software engineer',
      'fintech developer',
      'investment banking technology',
      'Java developer',
      'Spring Boot',
      'software engineer portfolio',
      'James Kwame Amo',
    ],
    robots: { index: true, follow: true },
    alternates: { canonical: 'https://kwameamo.com' },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Satoshi, served by Fontshare (its licence allows that, not copies in this public repo). */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        {/* The Wall's board size for this screen, set before anything paints so the board never jumps. */}
        <script dangerouslySetInnerHTML={{ __html: WALL_SCALE_SCRIPT }} />
      </head>
      <body className={`${geistMono.variable} antialiased`}>
        <Navigation />
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <main className="py-8 sm:py-12 lg:py-16">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
