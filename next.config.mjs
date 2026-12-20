import path from "node:path";
import withPWAInit from "@ducanh2912/next-pwa";

const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const withPWA = withPWAInit({
  dest: "public",
  // Disable PWA SW in dev and in demo mode so frequent demo updates never cause stale ChunkLoadErrors
  disable: isDemoMode || process.env.NODE_ENV === "development",
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    exclude: [
      /.*firestore\.googleapis\.com.*/,
      /.*securetoken\.googleapis\.com.*/,
      /.*identitytoolkit\.googleapis\.com.*/,
    ],
    runtimeCaching: [
      // Never intercept or cache live Firebase Auth / Firestore channels in the Service Worker.
      // IMPORTANT: urlPattern functions are serialized verbatim into sw.js, so they must be self-contained.
      {
        urlPattern: ({ url }) =>
          /(^|\.)(firestore|identitytoolkit|securetoken|firebaseinstallations|firebase)\.googleapis\.com$/i.test(
            url.hostname
          ) ||
          /(^|\.)firebaseio\.com$/i.test(url.hostname) ||
          /(^|\.)cloudinary\.com$/i.test(url.hostname),
        handler: "NetworkOnly",
      },
      // Override next-pwa's default cross-origin rule so Firebase & Cloudinary are excluded at runtime too
      {
        urlPattern: ({ sameOrigin, url }) =>
          !sameOrigin &&
          !/(^|\.)(firestore|identitytoolkit|securetoken|firebaseinstallations|firebase)\.googleapis\.com$/i.test(
            url.hostname
          ) &&
          !/(^|\.)firebaseio\.com$/i.test(url.hostname) &&
          !/(^|\.)cloudinary\.com$/i.test(url.hostname),
        handler: "NetworkFirst",
        options: {
          cacheName: "cross-origin",
          expiration: {
            maxEntries: 32,
            maxAgeSeconds: 3600,
          },
          networkTimeoutSeconds: 10,
        },
      },
    ],
  },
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
