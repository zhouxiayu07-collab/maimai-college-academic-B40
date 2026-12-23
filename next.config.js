/** @type {import('next').NextConfig} */
const isMobileExport = process.env.CAPACITOR_BUILD === '1';

const nextConfig = isMobileExport
    ? {
        output: 'export',
        trailingSlash: true,
        images: { unoptimized: true },
    }
    : {
        output: 'standalone',
    };

module.exports = nextConfig;
