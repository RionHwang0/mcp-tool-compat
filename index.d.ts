export type Profile = "openai-strict" | "anthropic-strict" | "gemini-parameters";
export interface Tool { name: string; inputSchema: Record<string, unknown> }
export interface Diagnostic { tool: string; profile: Profile; path: string; code: string; message: string }
export const profiles: readonly Profile[];
export function checkTools(input: Tool[] | { tools: Tool[] } | { result: { tools: Tool[] } }, selected?: readonly Profile[]): Diagnostic[];
