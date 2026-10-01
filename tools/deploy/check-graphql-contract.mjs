import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { missingContractFields } from "./graphql-contract.mjs";

const environment = process.argv[2] || "dev";
if (!["dev", "prod"].includes(environment)) throw new Error("Invalid deployment environment");
let apiId = process.env.APPSYNC_API_ID;
if (!apiId) {
  const stack = spawnSync(
    "aws",
    [
      "cloudformation",
      "describe-stacks",
      "--stack-name",
      `appsync-${environment}`,
      "--output",
      "json",
    ],
    { encoding: "utf8", env: process.env },
  );
  if (stack.status !== 0) throw new Error(stack.stderr || "Cannot resolve AppSync deployment");
  apiId = JSON.parse(stack.stdout).Stacks?.[0]?.Outputs?.find(
    (item) => item.OutputKey === "GraphqlApiId",
  )?.OutputValue;
}
if (!apiId)
  throw new Error("APPSYNC_API_ID could not be resolved for the deployment contract check");
const directory = await mkdtemp(join(tmpdir(), "vebgenix-schema-"));
try {
  const deployedPath = join(directory, "schema.graphql");
  const result = spawnSync(
    "aws",
    [
      "appsync",
      "get-introspection-schema",
      "--api-id",
      apiId,
      "--format",
      "SDL",
      "--include-directives",
      deployedPath,
    ],
    { encoding: "utf8", env: process.env },
  );
  if (result.status !== 0) throw new Error(result.stderr || "Cannot read deployed GraphQL schema");
  const expected = await readFile(
    new URL("../../contracts/backend-schema.graphql", import.meta.url),
    "utf8",
  );
  const deployed = await readFile(deployedPath, "utf8");
  const missing = missingContractFields(expected, deployed);
  if (missing.length)
    throw new Error(
      `Deploy the backend GraphQL contract before the frontend:\n${missing.map((item) => item.description).join("\n")}`,
    );
  console.log("Deployed AppSync schema satisfies the frontend contract.");
} finally {
  await rm(directory, { recursive: true, force: true });
}
