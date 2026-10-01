import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Refuse to publish a UI that requests fields absent from its deployed API.
await import("./check-graphql-contract.mjs");

const environment = (process.argv[2] || "dev").trim();
if (environment !== "dev" && environment !== "prod") {
  console.error(`Invalid environment: ${environment}`);
  process.exit(1);
}

const bucket = process.env.FRONTEND_BUCKET?.trim();
if (!bucket) {
  console.error("FRONTEND_BUCKET is required for frontend deployment.");
  process.exit(1);
}

const distributionId = process.env.CLOUDFRONT_DISTRIBUTION_ID?.trim();
const buildDir =
  process.env.FRONTEND_BUILD_DIR?.trim() || fileURLToPath(new URL("../../dist/", import.meta.url));

const assets = spawnSync(
  "aws",
  [
    "s3",
    "sync",
    `${buildDir}assets`,
    `s3://${bucket}/assets`,
    "--cache-control",
    "public,max-age=31536000,immutable",
  ],
  {
    stdio: "inherit",
    env: process.env,
    shell: false,
  },
);

if ((assets.status ?? 1) !== 0) {
  process.exit(assets.status ?? 1);
}

const shellFiles = spawnSync(
  "aws",
  [
    "s3",
    "sync",
    buildDir,
    `s3://${bucket}`,
    "--exclude",
    "assets/*",
    "--cache-control",
    "no-cache,no-store,must-revalidate",
  ],
  {
    stdio: "inherit",
    env: process.env,
    shell: false,
  },
);

if ((shellFiles.status ?? 1) !== 0) {
  process.exit(shellFiles.status ?? 1);
}

if (distributionId) {
  const invalidate = spawnSync(
    "aws",
    ["cloudfront", "create-invalidation", "--distribution-id", distributionId, "--paths", "/*"],
    {
      encoding: "utf8",
      env: process.env,
      shell: false,
    },
  );
  if ((invalidate.status ?? 1) !== 0) {
    process.stderr.write(invalidate.stderr || "CloudFront invalidation failed.\n");
    process.exit(invalidate.status ?? 1);
  }
  const invalidation = JSON.parse(invalidate.stdout);
  const invalidationId = invalidation?.Invalidation?.Id;
  if (!invalidationId) {
    console.error("CloudFront did not return an invalidation ID.");
    process.exit(1);
  }
  console.log(`Waiting for CloudFront invalidation ${invalidationId}...`);
  const wait = spawnSync(
    "aws",
    [
      "cloudfront",
      "wait",
      "invalidation-completed",
      "--distribution-id",
      distributionId,
      "--id",
      invalidationId,
    ],
    {
      stdio: "inherit",
      env: process.env,
      shell: false,
    },
  );
  process.exit(wait.status ?? 1);
}

process.exit(0);
