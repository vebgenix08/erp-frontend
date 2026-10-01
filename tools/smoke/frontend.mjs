const environment = (process.argv[2] || "dev").trim();
if (!["dev", "prod"].includes(environment)) throw new Error("Invalid environment");
const baseUrl = (
  environment === "prod" ? process.env.PROD_FRONTEND_BASE_URL : process.env.DEV_FRONTEND_BASE_URL
)?.trim();
if (!baseUrl) {
  console.error(`${environment === "prod" ? "PROD" : "DEV"}_FRONTEND_BASE_URL is required.`);
  process.exit(1);
}

const response = await fetch(baseUrl, { method: "GET" });
if (!response.ok) {
  console.error(`Production frontend smoke test failed: ${baseUrl} -> ${response.status}`);
  process.exit(1);
}
const html = await response.text();
if (!/<title>Vebgenix<\/title>/i.test(html)) {
  console.error("Production frontend smoke test failed: expected Vebgenix document title.");
  process.exit(1);
}
const assetPaths = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(
  (match) => match[1],
);
if (!assetPaths.length) {
  console.error("Production frontend smoke test failed: no JavaScript or CSS assets were found.");
  process.exit(1);
}
const failures = (
  await Promise.all(
    assetPaths.map(async (assetPath) => {
      const url = new URL(assetPath, baseUrl).toString();
      const assetResponse = await fetch(url, { method: "GET" });
      return { url, status: assetResponse.status, ok: assetResponse.ok };
    }),
  )
).filter((asset) => !asset.ok);
if (failures.length) {
  for (const failure of failures) {
    console.error(`Production frontend asset failed: ${failure.url} -> ${failure.status}`);
  }
  process.exit(1);
}
console.log(`${environment} frontend smoke test passed: ${baseUrl}`);
