import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/huellas", destination: "/huellas/index.html", permanent: false },
      {
        source: "/navidad",
        destination: "https://esta-navidad-regala-mexico.vercel.app/",
        permanent: false,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,

  outputFileTracingIncludes: {
    "/api/cron/certificates": [
      "./node_modules/@fontsource/eb-garamond/files/*400*.woff",
      "./public/branding/fundacion-oficial.jpeg",
      "./certs/prod-ca-2021.crt",
    ],
    "/api/payments/webhook": [
      "./node_modules/@fontsource/eb-garamond/files/*400*.woff",
      "./public/branding/fundacion-oficial.jpeg",
      "./certs/prod-ca-2021.crt",
    ],
    "/api/payments/intent": [
      "./certs/prod-ca-2021.crt",
    ],
    "/api/contact": [
      "./certs/prod-ca-2021.crt",
    ],
  },
};

export default nextConfig;
