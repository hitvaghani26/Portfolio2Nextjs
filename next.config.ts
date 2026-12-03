import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Keep earlier case-study links working after combining the healthcare work.
    return [
      ['healthcare-booking-and-results', 'booking-and-results'],
      ['backend-order-performance', 'order-performance'],
      ['healthcare-partner-integration', 'partner-integration'],
      ['multilingual-content-and-media', 'multilingual-content'],
      ['collection-staff-mobile-app', 'collection-app'],
    ].map(([slug, section]) => ({
      source: `/projects/${slug}`,
      destination: `/projects/healthcare-and-wellness#${section}`,
      permanent: false,
    }));
  },
};

export default nextConfig;
