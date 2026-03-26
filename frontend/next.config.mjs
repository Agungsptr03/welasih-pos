/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export for Capacitor native app packaging
  output: 'export',
  // Disable Next.js image optimization (not supported in static export / Capacitor)
  images: {
    unoptimized: true,
  },
  // Disable strict mode to avoid double effect invocations during dev
  reactStrictMode: false,
  // Trailing slash for Capacitor file:// protocol compatibility
  trailingSlash: true,
};

export default nextConfig;
