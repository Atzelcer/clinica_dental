/**
 * @type {import('next').NextConfig}
 * output standalone para Docker + VM Ampere (Oracle Cloud Always Free)
 */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
};
module.exports = nextConfig;
