// A small MCP server (Streamable HTTP, JSON responses, no sessions). Tested in src/test/mcp.test.ts.

export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export interface Tool<C> {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnly: boolean;
  run: (args: Record<string, unknown>, ctx: C) => Promise<unknown>;
}

export class ToolError extends Error {}

interface RpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const result = (id: RpcRequest["id"], r: unknown) => ({ jsonrpc: "2.0", id, result: r });
const failure = (id: RpcRequest["id"], code: number, message: string) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

async function one<C>(
  req: RpcRequest,
  tools: Tool<C>[],
  ctx: C,
  info: { name: string; version: string; instructions: string },
) {
  const isNotification = req.id === undefined;
  if (req.jsonrpc !== "2.0" || typeof req.method !== "string")
    return isNotification ? null : failure(req.id, -32600, "Invalid request");
  if (isNotification) return null; // notifications/initialized and friends need no reply
  switch (req.method) {
    case "initialize": {
      const asked = String(req.params?.["protocolVersion"] ?? "");
      return result(req.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: info.name, version: info.version },
        instructions: info.instructions,
      });
    }
    case "ping":
      return result(req.id, {});
    case "tools/list":
      return result(req.id, {
        tools: tools.map((t) => ({
          name: t.name,
          title: t.title,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: {
            title: t.title,
            readOnlyHint: t.readOnly,
            destructiveHint: !t.readOnly,
            openWorldHint: false,
          },
        })),
      });
    case "tools/call": {
      const name = String(req.params?.["name"] ?? "");
      const tool = tools.find((t) => t.name === name);
      if (!tool) return failure(req.id, -32602, `Unknown tool: ${name}`);
      const args = (req.params?.["arguments"] ?? {}) as Record<string, unknown>;
      try {
        const out = await tool.run(args, ctx);
        return result(req.id, {
          content: [{ type: "text", text: JSON.stringify(out, null, 1) }],
          structuredContent:
            out && typeof out === "object" && !Array.isArray(out) ? out : { result: out },
          isError: false,
        });
      } catch (e) {
        const msg = e instanceof ToolError ? e.message : "Something went wrong. Try again.";
        if (!(e instanceof ToolError)) console.error("mcp tool failed", name);
        return result(req.id, { content: [{ type: "text", text: msg }], isError: true });
      }
    }
    case "resources/list":
      return result(req.id, { resources: [] });
    case "prompts/list":
      return result(req.id, { prompts: [] });
    default:
      return failure(req.id, -32601, `Method not found: ${req.method}`);
  }
}

/** Handle one POST body (a single message or a batch). Returns null when there is nothing to send back (202). */
export async function handleMcp<C>(
  body: unknown,
  tools: Tool<C>[],
  ctx: C,
  info: { name: string; version: string; instructions: string },
) {
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((b) => one(b as RpcRequest, tools, ctx, info)))).filter(
      Boolean,
    );
    return out.length ? out : null;
  }
  if (!body || typeof body !== "object") return failure(null, -32700, "Parse error");
  return one(body as RpcRequest, tools, ctx, info);
}

// Small argument readers that turn bad input into a clear message for Claude.
export const str = (
  a: Record<string, unknown>,
  k: string,
  required = false,
): string | undefined => {
  const v = a[k];
  if (v == null || v === "") {
    if (required) throw new ToolError(`${k} is required`);
    return undefined;
  }
  if (typeof v !== "string") throw new ToolError(`${k} must be text`);
  return v.trim();
};
export const numArg = (
  a: Record<string, unknown>,
  k: string,
  required = false,
): number | undefined => {
  const v = a[k];
  if (v == null || v === "") {
    if (required) throw new ToolError(`${k} is required`);
    return undefined;
  }
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) throw new ToolError(`${k} must be a number`);
  return n;
};
export const dateArg = (
  a: Record<string, unknown>,
  k: string,
  required = false,
): string | undefined => {
  const v = str(a, k, required);
  if (v != null && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new ToolError(`${k} must be YYYY-MM-DD`);
  return v;
};
