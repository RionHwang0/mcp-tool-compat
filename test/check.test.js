import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkTools } from "../index.js";

const tools = [{name: "lookup", inputSchema: {type: "object", additionalProperties: false, properties: {"a/b": {type: "string"}}}}];
test("diagnostics use RFC 6901 positions and preserve the input", () => {
  const before = JSON.stringify(tools);
  const results = checkTools({result:{tools}}, ["openai-strict","anthropic-strict"]);
  assert.deepEqual(results.map(d => [d.profile,d.path]), [["openai-strict","/properties/a~1b"]]);
  assert.equal(JSON.stringify(tools), before);
});
test("Gemini profile targets typed parameters", () => {
  assert.equal(checkTools(tools, ["gemini-parameters"])[0].path, "/additionalProperties");
});
test("CLI exit codes for clean, incompatible, and invalid input", () => {
  const cli = fileURLToPath(new URL("../cli.js", import.meta.url));
  const run = (body) => spawnSync(process.execPath,[cli,"--json","--profile","openai-strict","-"],{input:body,encoding:"utf8"});
  assert.equal(run(JSON.stringify({tools:[]})).status, 0);
  assert.equal(run(JSON.stringify(tools)).status, 1);
  assert.equal(run("{}").status, 2);
});
