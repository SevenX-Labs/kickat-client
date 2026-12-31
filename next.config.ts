import type { NextConfig } from "next";

// Reported, not enforced: Razorpay checkout and the 3D hero need a live test
// first. Once the console is clean, merge this into Content-Security-Policy.
// 'unsafe-inline' scripts stay until nonces are added, which would force every
// page to render dynamically.
const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://checkout.razorpay.com https://cdn.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data: https://api.kickat.in https://*.razorpay.com https://nominatim.openstreetmap.org https://photon.komoot.io https://raw.githack.com https://raw.githubusercontent.com https://www.gstatic.com",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "form-action 'self' https://api.razorpay.com",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  },
  { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  reactCompiler: true,
  compress: true,
  // The API may ask the build to wait a minute before the next request
  staticPageGenerationTimeout: 180,
  productionBrowserSourceMaps: false,
  experimental: {
    optimizePackageImports: ["lucide-react", "lenis"],
    // Reopen a visited page without asking the server again. Safe because pages are
    // rendered as a guest; anything personal is loaded in the browser.
    staleTimes: { dynamic: 300, static: 300 },
    // Make the ready-made pages two at a time, so the API is not overloaded
    cpus: 1,
    staticGenerationMaxConcurrency: 2,
  },
  images: {
    // Bypass Vercel's /_next/image optimizer so hitting the monthly free
    // transformation quota (HTTP 402) never breaks product/category images.
    // Images load directly from Supabase Storage / static public assets.
    unoptimized: true,
    formats: ["image/webp"],
    imageSizes: [128, 384],
    deviceSizes: [640, 828, 1200],
    minimumCacheTTL: 31 * 24 * 60 * 60,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "mspqduxvrypexahkkxjz.supabase.co",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "ap.kickat.in",
      },
      {
        protocol: "https",
        hostname: "cdn.kickat.in",
      },
      {
        protocol: "https",
        hostname: "api.kickat.in",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "cdn.pixabay.com",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
      },
      {
        protocol: "https",
        hostname: "**.flixcart.com",
      },
      {
        protocol: "https",
        hostname: "**.media-amazon.com",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      {
        source: "/checkout/place-orderr",
        destination: "/checkout/place-order",
        permanent: true,
      },
      // The fish shop is called aquarium
      {
        source: "/:list(category|categories)/fish",
        destination: "/category/aquarium",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
