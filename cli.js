#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { checkTools, profiles } from "./index.js";

const args = process.argv.slice(2);
const usage = "Usage: mcp-tool-compat [--profile NAME[,NAME...]] [--json] FILE|-";
if (args.includes("--help")) {
  console.log(usage + "\nProfiles: " + profiles.join(", "));
} else {
  try {
    let selected = profiles;
    let file;
    let json = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--profile" && args[i + 1]) selected = args[++i].split(",");
      else if (arg === "--json") json = true;
      else if (file === undefined && (arg === "-" || !arg.startsWith("-"))) file = arg;
      else throw new Error(usage);
    }
    if (!file) throw new Error(usage);
    const results = checkTools(JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8")), selected);
    if (json) console.log(JSON.stringify(results, null, 2));
    else if (!results.length) console.log("No known incompatibilities found for " + selected.join(", "));
    else for (const d of results) console.log(d.tool + " [" + d.profile + "] " + d.path + ": " + d.message);
    process.exitCode = results.length ? 1 : 0;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
