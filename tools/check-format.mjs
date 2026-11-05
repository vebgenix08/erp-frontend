import { spawnSync } from "node:child_process";

let base = process.env.CHECK_FORMAT_BASE;
if (!base || /^0+$/.test(base)) base = "HEAD^";

const diff = spawnSync("git", ["diff", "--name-only", "--diff-filter=ACMR", `${base}..HEAD`], {
  encoding: "utf8",
});
if (diff.status !== 0) {
  process.stderr.write(diff.stderr || "Unable to determine changed files for formatting check.\n");
  process.exit(diff.status ?? 1);
}

const supported = /\.(?:[cm]?[jt]sx?|json|md|mdx|ya?ml|graphql|html|css|scss)$/i;
const targets = diff.stdout.split(/\r?\n/).filter((file) => supported.test(file));
if (targets.length === 0) {
  console.log("No changed Prettier-supported files; formatting check skipped.");
  process.exit(0);
}

const result = spawnSync("pnpm", ["exec", "prettier", "--check", ...targets], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
