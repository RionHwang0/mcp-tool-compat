/** Static checks for raw tool schemas, before SDK conversion or transmission. */
export const profiles = Object.freeze(["openai-strict", "anthropic-strict", "gemini-parameters"]);

const strictUnsupported = {
  "openai-strict": new Set(["allOf", "not", "dependentRequired", "dependentSchemas", "if", "then", "else", "oneOf"]),
  "anthropic-strict": new Set(["oneOf", "not", "if", "then", "else"]),
};
// Gemini's typed FunctionDeclaration.parameters route uses a Schema message.
// parametersJsonSchema is a different route and outside this profile.
const geminiFields = new Set([
  "type", "format", "title", "description", "nullable", "enum", "items",
  "maxItems", "minItems", "properties", "required", "minProperties",
  "maxProperties", "minimum", "maximum", "minLength", "maxLength",
  "pattern", "example", "anyOf", "propertyOrdering", "default",
]);
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const escapePointer = (key) => key.replaceAll("~", "~0").replaceAll("/", "~1");

export function checkTools(input, selected = profiles) {
  if (!Array.isArray(selected) || !selected.length || selected.some((p) => !profiles.includes(p))) {
    throw new TypeError("Select one or more known profiles: " + profiles.join(", "));
  }
  const tools = Array.isArray(input) ? input : input?.tools ?? input?.result?.tools;
  if (!Array.isArray(tools)) throw new TypeError("Expected tools/list result, JSON-RPC response or tool array");
  const diagnostics = [];
  for (const tool of tools) {
    if (!record(tool) || typeof tool.name !== "string" || !tool.name.trim() || !record(tool.inputSchema)) {
      throw new TypeError("Each tool must include a name and an inputSchema object");
    }
    for (const profile of new Set(selected)) {
      function report(path, code, message) {
        diagnostics.push({ tool: tool.name, profile, path, code, message });
      }
      function walk(schema, path, root = false) {
        if (!record(schema)) {
          report(path, "schema-object", "Expected a schema object");
          return;
        }
        if (root && schema.type !== "object") {
          report(path, "object-root", "MCP inputSchema must declare an object root");
        }
        if (profile === "openai-strict" && root && "anyOf" in schema) {
          report(path + "/anyOf", "root-union", "An OpenAI strict tool cannot have a root anyOf");
        }
        if (profile === "anthropic-strict" && "anyOf" in schema && ("type" in schema || "properties" in schema)) {
          report(path + "/anyOf", "mixed-union", "Claude strict schemas cannot combine anyOf with type or properties in the same object");
        }
        if (profile === "gemini-parameters") {
          for (const key of Object.keys(schema)) {
            if (!geminiFields.has(key)) report(path + "/" + escapePointer(key), "typed-field", "Field is outside the Gemini typed parameters profile");
          }
          if (Array.isArray(schema.type)) report(path + "/type", "type-array", "The typed parameters route needs a single type");
        } else {
          for (const key of strictUnsupported[profile]) {
            if (key in schema) report(path + "/" + key, "unsupported-keyword", key + " is outside this strict profile");
          }
          if (schema.type === "object" || (Array.isArray(schema.type) && schema.type.includes("object")) || "properties" in schema) {
            if (schema.additionalProperties !== false) {
              report(path + "/additionalProperties", "closed-object", "Set additionalProperties to false");
            }
            if (profile === "openai-strict" && record(schema.properties)) {
              const required = new Set(Array.isArray(schema.required) ? schema.required : []);
              for (const key of Object.keys(schema.properties)) {
                if (!required.has(key)) report(path + "/properties/" + escapePointer(key), "required-field", "List this field in required for strict mode");
              }
            }
          }
        }
        for (const key of ["properties", "$defs", "definitions", "patternProperties", "dependentSchemas"]) {
          if (record(schema[key])) {
            for (const [name, child] of Object.entries(schema[key])) walk(child, path + "/" + key + "/" + escapePointer(name));
          }
        }
        for (const key of ["items", "additionalProperties", "not", "if", "then", "else", "contains"]) {
          if (record(schema[key])) walk(schema[key], path + "/" + key);
        }
        for (const key of ["anyOf", "oneOf", "allOf", "prefixItems"]) {
          if (Array.isArray(schema[key])) schema[key].forEach((child, i) => walk(child, path + "/" + key + "/" + i));
        }
      }
      walk(tool.inputSchema, "", true);
    }
  }
  return diagnostics;
}
