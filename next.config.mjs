/** @type {import('next').NextConfig} */
const isApkExport = process.env.BUILD_APK === '1';

const nextConfig = {
  reactStrictMode: true,
  ...(isApkExport
    ? {
        output: 'export',
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
