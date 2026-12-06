const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const normalizedApiUrl = rawApiUrl.endsWith('/api/v1') ? rawApiUrl : `${rawApiUrl}/api/v1`;
const normalizedWsUrl = process.env.NEXT_PUBLIC_WS_URL || rawApiUrl.replace(/\/api\/v1\/?$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow verification builds alongside the running development server/junction.
  distDir: process.env.ZERIFY_NEXT_DIST_DIR || '.next',
  outputFileTracingRoot: require('path').resolve(__dirname, '../..'),
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: '/api/backend',
    ZERIFY_BACKEND_URL: normalizedApiUrl,
    NEXT_PUBLIC_WS_URL: normalizedWsUrl,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
      {
        source: '/:asset((?!_next/|api/).*\\.(?:png|jpg|jpeg|webp|svg|ico|gif|woff|woff2|ttf|json|lottie))',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
