import path from "node:path";
import withPWAInit from "@ducanh2912/next-pwa";

const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const withPWA = withPWAInit({
  dest: "public",
  // Disable PWA SW in dev and in demo mode so frequent demo updates never cause stale ChunkLoadErrors
  disable: isDemoMode || process.env.NODE_ENV === "development",
  // Exclude firestore and auth api requests from caching
  workboxOptions: {
    exclude: [/.*firestore\.googleapis\.com.*/, /.*securetoken\.googleapis\.com.*/, /.*identitytoolkit\.googleapis\.com.*/],
  }
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  // [DEMO] Remove this webpack block to disable demo mode bundling
  webpack: (config) => {
    if (isDemoMode) {
      config.resolve.alias = {
        ...config.resolve.alias,
        "firebase/app$": path.resolve(process.cwd(), "src/demo/firebaseAppShim.ts"),
        "firebase/auth$": path.resolve(process.cwd(), "src/demo/firebaseAuthShim.ts"),
        "firebase/firestore$": path.resolve(process.cwd(), "src/demo/firebaseFirestoreShim.ts"),
        "firebase/storage$": path.resolve(process.cwd(), "src/demo/firebaseStorageShim.ts"),
        "@/lib/cloudinary": path.resolve(process.cwd(), "src/demo/cloudinaryShim.ts"),
        [path.resolve(process.cwd(), "src/lib/cloudinary")]: path.resolve(process.cwd(), "src/demo/cloudinaryShim.ts"),
      };
    }
    return config;
  },
};

export default withPWA(nextConfig);
