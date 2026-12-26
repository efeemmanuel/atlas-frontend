import type { NextConfig } from "next";

const live = process.env.NODE_ENV === 'production';
/** Where the maps come from: OpenFreeMap, or the address set in .env. */
const maps = [...new Set(['https://tiles.openfreemap.org', process.env.NEXT_PUBLIC_MAP_STYLE, process.env.NEXT_PUBLIC_MAP_STYLE_DARK].filter((x): x is string => !!x).map((x) => new URL(x).origin))].join(' ');

/**
 * What a page may load. Scripts, data and forms only go to Atlas itself (and the map), so even a trick that gets into a page
 * can't fetch a stranger's script or send anything away. Next writes small scripts into the page, hence 'unsafe-inline'. Pictures may come from any https
 * address: a business's logo and files are kept elsewhere.
 */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${live ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob: ${maps} https://photon.komoot.io`, // photon: address search
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        // A tracking or reset link must not travel to another site in the "came from" line.
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), screen-wake-lock=(self), microphone=(self), payment=(), usb=()' },
        ...(live ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
      ],
    },
  ],
  // A rider's page and a delivery link are one ready-made page each; the browser reads the key from the address (useToken). With the key
  // as a part of the route, Next would ask the server for it on every opening, and the page would stay empty without network.
  rewrites: async () => ['r', 'd'].map((x) => ({ source: `/${x}/:token`, destination: `/${x}` })),
  // Old addresses, from before these screens were renamed.
  redirects: async () => [
    { source: '/alerts', destination: '/notifications', permanent: false },
    { source: '/appearance', destination: '/settings?tab=look', permanent: false },
  ],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
