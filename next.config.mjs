/** @type {import('next').NextConfig} */
const isApkExport = process.env.BUILD_APK === '1';
const customDistDir = process.env.NEXT_BUILD_DIR || '';

const cleanedEnvKey = (process.env.GEMINI_API_KEY || '')
  .trim()
  .replace(/^['"]|['"]$/g, '');

const nextConfig = {
  reactStrictMode: true,
  ...(isApkExport
    ? {
        output: 'export',
        trailingSlash: true,
        images: { unoptimized: true },
        env: {
          NEXT_PUBLIC_APK_DEFAULT_GEMINI_KEY: cleanedEnvKey,
        },
      }
    : customDistDir
    ? { distDir: customDistDir }
    : {}),
};

export default nextConfig;
