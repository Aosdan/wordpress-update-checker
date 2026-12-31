#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { checkInventory, shouldFail } from "./checker.js";
import { formatJson, formatText } from "./report.js";

const USAGE = `Usage:
  node dist/src/cli.js --demo [--json]
  node dist/src/cli.js --file inventory.json [--json] [--fail-on security|major|any]

The inventory is JSON: either this tool's format (see examples/) or
WP-CLI output from "wp plugin list --format=json".

Exit codes: 0 = ok, 1 = an update at/above --fail-on level exists,
2 = usage or file error.`;

async function main(argv: string[]): Promise<number> {
  let file: string | null = null;
  let demo = false;
  let json = false;
  let failOn: "security" | "major" | "any" | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--demo") demo = true;
    else if (arg === "--json") json = true;
    else if (arg === "--file") file = argv[++i] ?? null;
    else if (arg === "--fail-on") {
      const value = argv[++i];
      if (value !== "security" && value !== "major" && value !== "any") {
        console.error(`--fail-on needs security, major or any\n\n${USAGE}`);
        return 2;
      }
      failOn = value;
    } else if (arg === "--help" || arg === "-h") {
      console.log(USAGE);
      return 0;
    } else {
      console.error(`Unknown argument: ${arg}\n\n${USAGE}`);
      return 2;
    }
  }

  if (!demo && !file) {
    console.error(USAGE);
    return 2;
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const path = demo
    ? join(here, "..", "..", "examples", "demo-inventory.json")
    : (file as string);

  let data: unknown;
  try {
    data = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    console.error(`Could not read inventory "${path}": ${(error as Error).message}`);
    return 2;
  }

  const report = checkInventory(data);
  process.stdout.write(json ? formatJson(report) : formatText(report));
  return failOn && shouldFail(report, failOn) ? 1 : 0;
}

process.exitCode = await main(process.argv.slice(2));
