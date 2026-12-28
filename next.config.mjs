/** @type {import('next').NextConfig} */
const nextConfig = { serverExternalPackages: ["pg", "@aws-sdk/client-s3"] };

export default nextConfig;
