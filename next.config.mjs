/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pg", "@aws-sdk/client-s3"],
  async redirects() {
    // Keep existing referral links working. The Paystack return route stays separate.
    return ["/partner-program", "/partner-programme"].map(source => ({
      source, destination: "/partnership-program", permanent: true,
    }));
  },
};

export default nextConfig;
