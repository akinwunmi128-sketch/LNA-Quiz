"use client";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { isConvexConfigured } from "@/lib/demo/mode";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convexClient = convexUrl ? new ConvexReactClient(convexUrl) : null;

/**
 * Mounts ConvexProvider only when NEXT_PUBLIC_CONVEX_URL is configured.
 * In Frontend Demo Mode this is a no-op wrapper so the app boots with zero setup.
 */
export function ConvexClientProvider({
  children,
  scope,
}: {
  children: React.ReactNode;
  scope: string;
}) {
  if (!isConvexConfigured() || !convexClient) return <>{children}</>;
  return (
    <ConvexAuthProvider
      key={scope}
      storageNamespace={convexUrl + "-" + scope}
      client={convexClient}
      shouldHandleCode={false}
    >
      {children}
    </ConvexAuthProvider>
  );
}
