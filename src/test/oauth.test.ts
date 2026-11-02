import { describe, expect, it } from "vitest";
import { pkceMatches, redirectMatches, redirectUriAllowed, sha256 } from "@/lib/oauth";
import { ToolError, handleMcp, type Tool } from "@/lib/mcp";

describe("OAuth checks", () => {
  it("allows Claude's callbacks and loopback redirects only", () => {
    expect(redirectUriAllowed("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(redirectUriAllowed("https://claude.com/api/mcp/auth_callback")).toBe(true);
    expect(redirectUriAllowed("https://claude-auth.example/callback")).toBe(false);
    expect(redirectUriAllowed("http://localhost:3118/callback")).toBe(true);
    expect(redirectUriAllowed("http://evil.example/callback")).toBe(false);
    expect(redirectUriAllowed("javascript:alert(1)")).toBe(false);
  });
  it("matches registered redirects, loopback on any port", () => {
    expect(
      redirectMatches(
        ["https://claude.ai/api/mcp/auth_callback"],
        "https://claude.ai/api/mcp/auth_callback",
      ),
    ).toBe(true);
    expect(
      redirectMatches(
        ["https://claude.ai/api/mcp/auth_callback"],
        "https://claude.ai/api/mcp/auth_callback?x=1",
      ),
    ).toBe(false);
    expect(redirectMatches(["http://localhost/callback"], "http://localhost:51234/callback")).toBe(
      true,
    );
    expect(redirectMatches(["http://localhost/callback"], "http://localhost:51234/other")).toBe(
      false,
    );
    expect(redirectMatches(["http://127.0.0.1/callback"], "http://localhost:5/callback")).toBe(
      false,
    );
  });
  it("checks PKCE S256 (RFC 7636 example)", async () => {
    expect(
      await pkceMatches(
        "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      ),
    ).toBe(true);
    expect(
      await pkceMatches(
        "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXX",
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      ),
    ).toBe(false);
    expect(await sha256("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("MCP messages", () => {
  const tools: Tool<{ n: number }>[] = [
    {
      name: "add",
      title: "Add",
      description: "adds",
      readOnly: true,
      inputSchema: { type: "object" },
      run: async (a, c) => ({ sum: Number(a["x"]) + c.n }),
    },
    {
      name: "fail",
      title: "Fail",
      description: "fails",
      readOnly: true,
      inputSchema: { type: "object" },
      run: async () => {
        throw new ToolError("Nope");
      },
    },
  ];
  const info = { name: "t", version: "1", instructions: "i" };
  it("negotiates the protocol version", async () => {
    const r = (await handleMcp(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
      tools,
      { n: 1 },
      info,
    )) as { result: { protocolVersion: string } };
    expect(r.result.protocolVersion).toBe("2025-06-18");
    const r2 = (await handleMcp(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } },
      tools,
      { n: 1 },
      info,
    )) as { result: { protocolVersion: string } };
    expect(r2.result.protocolVersion).toBe("2025-11-25");
  });
  it("lists and calls tools, and reports tool errors as results", async () => {
    const list = (await handleMcp(
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      tools,
      { n: 1 },
      info,
    )) as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(list.result.tools.map((t) => t.name)).toEqual(["add", "fail"]);
    const call = (await handleMcp(
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "add", arguments: { x: 2 } } },
      tools,
      { n: 1 },
      info,
    )) as { result: { structuredContent: unknown; isError: boolean } };
    expect(call.result).toMatchObject({ structuredContent: { sum: 3 }, isError: false });
    const bad = (await handleMcp(
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "fail" } },
      tools,
      { n: 1 },
      info,
    )) as { result: { isError: boolean; content: { text: string }[] } };
    expect([bad.result.isError, bad.result.content[0]!.text]).toEqual([true, "Nope"]);
  });
  it("ignores notifications and rejects unknown methods", async () => {
    expect(
      await handleMcp(
        { jsonrpc: "2.0", method: "notifications/initialized" },
        tools,
        { n: 1 },
        info,
      ),
    ).toBeNull();
    expect(
      await handleMcp({ jsonrpc: "2.0", id: 5, method: "nope" }, tools, { n: 1 }, info),
    ).toMatchObject({ error: { code: -32601 } });
  });
});
