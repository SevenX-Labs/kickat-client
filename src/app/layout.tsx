import type { Metadata } from "next";
import { Geist, Geist_Mono, Lora, Fraunces, IBM_Plex_Mono } from "next/font/google";
import { Navbar } from "@/components/common/Navbar";
import { BottomNav } from "@/components/common/BottomNav";
import { SmoothScrollProvider } from "@/components/common/SmoothScrollProvider";
import { QueryProvider } from "@/components/common/QueryProvider";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { PRICE_WAIT_SCRIPT } from "@/services/api";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  style: ["normal", "italic"],
  preload: false,
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  preload: false,
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  preload: false,
});

export const metadata: Metadata = {
  title: "KickAt",
  description: "KickAt Ecommerce Platform",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // The script below may add an attribute before React starts
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${lora.variable} ${fraunces.variable} ${ibmPlexMono.variable} antialiased`}
    >
      <body className="flex flex-col min-h-screen">
        <script dangerouslySetInnerHTML={{ __html: PRICE_WAIT_SCRIPT }} />
        <QueryProvider>
          <AuthProvider>
            <WishlistProvider>
              <CartProvider>
                <SmoothScrollProvider>
                  <Navbar />
                  {children}
                  <BottomNav />
                </SmoothScrollProvider>
              </CartProvider>
            </WishlistProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
