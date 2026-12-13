/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // STATIC_EXPORT=1 builds a static copy (used for the hosted preview). Vercel uses the normal build.
  ...(process.env.STATIC_EXPORT ? { output: 'export', trailingSlash: true, basePath: process.env.BASE_PATH || '' } : {}),
};
export default nextConfig;
