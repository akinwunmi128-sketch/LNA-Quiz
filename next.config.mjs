// An explicit live build must never silently fall back to the demo.
if (["false", "0"].includes(process.env.NEXT_PUBLIC_DEMO_MODE) &&
    !process.env.NEXT_PUBLIC_CONVEX_URL?.trim()) {
  throw new Error("Set NEXT_PUBLIC_CONVEX_URL before building in live mode.");
}

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;
