import type { NextConfig } from "next";

const previewUrl = process.env.FIGMA ? process.env.FIGMA_PUBLIC_URL : undefined;
const previewHost = previewUrl && URL.canParse(previewUrl)
  ? new URL(previewUrl).hostname
  : undefined;

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "local-origin.dev",
    "*.local-origin.dev",
    "127.0.0.1:3000",
    "172.31.142.81:3000",
    ...Array.from({ length: 10 }, (_, i) => `localhost:${3000 + i}`),
    ...(previewHost ? [previewHost] : []),
  ],
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/admin/live": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/.pnpm/@napi-rs+canvas*/node_modules/@napi-rs/canvas*/**/*",
    ],
    "/(workspace)/admin/live": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/.pnpm/@napi-rs+canvas*/node_modules/@napi-rs/canvas*/**/*",
    ],
  },
  output: "standalone",
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
