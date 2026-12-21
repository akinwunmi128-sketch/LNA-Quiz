// One-time signing key setup for an anonymous loopback deployment only.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { generateKeyPair, exportPKCS8, exportJWK } from "jose";
const local = readFileSync(".env.local", "utf8");
assert.match(local, /^CONVEX_DEPLOYMENT=anonymous:/m);
assert.match(local, /^NEXT_PUBLIC_CONVEX_URL=http:\/\/127\.0\.0\.1:3210$/m);
for (const name of [
  "CONVEX_DEPLOY_KEY",
  "CONVEX_DEPLOYMENT",
  "CONVEX_SELF_HOSTED_URL",
  "CONVEX_SELF_HOSTED_ADMIN_KEY",
])
  assert(!process.env[name]);
const { privateKey, publicKey } = await generateKeyPair("RS256", {
  extractable: true,
});
const privatePem = (await exportPKCS8(privateKey)).trim().replaceAll("\n", " ");
const publicSet = JSON.stringify({
  keys: [{ ...(await exportJWK(publicKey)), use: "sig", alg: "RS256" }],
});
const existing = execFileSync("npx", ["convex", "env", "list"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});
assert(
  !/JWT_PRIVATE_KEY|JWKS/.test(existing),
  "Signing configuration already exists. Refusing to rotate keys.",
);
for (const [key, input] of Object.entries({
  JWT_PRIVATE_KEY: privatePem,
  JWKS: publicSet,
})) {
  execFileSync("npx", ["convex", "env", "set", key], {
    input,
    stdio: ["pipe", "ignore", "ignore"],
  });
}
