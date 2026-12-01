import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  // The CSS (21 KB compressed) arrives inside the HTML: on 3G a separate stylesheet costs a round
  // trip and competes with the font for bandwidth before anything can paint. Return visits read
  // pages from the service worker, so the lost stylesheet cache costs little.
  experimental: { inlineCss: true },
  // The microphone and motion sensors are used by the Live Lab only, on this origin only.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Permissions-Policy', value: 'microphone=(self), accelerometer=(self), gyroscope=(self), camera=()' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // the service worker must never be cached itself, so a new build always reaches the device
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
