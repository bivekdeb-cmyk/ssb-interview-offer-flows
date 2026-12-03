import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The UG (BBA) admissions prototype is a static export served from public/ug-admissions.
  async rewrites() {
    return [
      { source: "/ug-admissions", destination: "/ug-admissions/index.html" },
      { source: "/ug-admissions/dashboard", destination: "/ug-admissions/dashboard.html" },
      { source: "/ug-admissions/application", destination: "/ug-admissions/application.html" },
      { source: "/ug-admissions-v2", destination: "/ug-admissions-v2/index.html" },
      { source: "/ug-admissions-v2/dashboard", destination: "/ug-admissions-v2/dashboard.html" },
      { source: "/ug-admissions-v2/application", destination: "/ug-admissions-v2/application.html" },
    ];
  },
};

export default nextConfig;
