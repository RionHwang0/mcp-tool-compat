# mcp-tool-compat

Find known incompatibilities in an MCP tools/list snapshot before sending tool definitions to a model provider. The offline checker reports the tool, profile, JSON Pointer and reason for each finding. It leaves schemas untouched.

Install the checker in your project for local use and CI.

```sh
npm install --save-dev mcp-tool-compat
```

```sh
npx mcp-tool-compat --profile openai-strict --json tools.json
```

```js
import { checkTools } from "mcp-tool-compat";
const findings = checkTools({ tools: [{ name: "search", inputSchema: {
  type: "object", properties: { q: { type: "string" } }, additionalProperties: false
} }] }, ["openai-strict"]);
console.log(findings[0].path); // /properties/q
```

Input can be a tool array, a tools/list result or a JSON-RPC response. Use `-` for stdin. The CLI exits 0 when it finds no issues, 1 on findings and 2 on malformed input or invalid arguments.

| API profile | Selected checks |
|---|---|
| openai-strict | Object root, closed objects, required properties, unions and unsupported composition keywords |
| anthropic-strict | Closed objects, unsupported composition keywords, anyOf mixed with type/properties |
| gemini-parameters | Typed Schema fields and scalar type. The separate parametersJsonSchema route has different rules. |

Run `node cli.js --profile openai-strict examples/tools.json` after cloning for three examples with different outcomes. Use this to inspect the raw schema exported by the server. SDKs may rewrite a schema before transmission. A clean result covers the shipped rules only. No model calls or API keys are needed.

Rules reference the [OpenAI strict schema subset](https://developers.openai.com/api/docs/guides/structured-outputs), [Claude strict schema subset](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) and [Gemini typed Schema message](https://ai.google.dev/api/caching#Schema).

## Run the checker in CI

After `npm ci`, run `npx --no-install mcp-tool-compat --profile openai-strict --json tools.json` on your exported snapshot. Findings cause the job to fail. The [regression workflow](.github/workflows/schema-example.yml) installs the published package and checks the known failure from [Cloudflare issue 391](https://github.com/cloudflare/mcp-server-cloudflare/issues/391). Its [minimal fixture](examples/cloudflare-391.json) wraps the optional location parameter from that report. All three profiles report `/properties/primary_location_hint/anyOf/0/not`.
