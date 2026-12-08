import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import test from "node:test";

import { guardDecision } from "../antigravity/guard.ts";
import { BROWSER_GUIDELINES, BROWSER_TOOLS } from "../src/browser-tools.ts";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("the Antigravity MCP server lists every browser tool and answers a call", { timeout: 60_000 }, async () => {
  const server = spawn(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", new URL("antigravity/mcp-server.ts", root).pathname],
    // A port nothing listens on, so the status probe never touches a real browser.
    { env: { ...process.env, PI_BROWSER_PORT: "9" }, stdio: ["pipe", "pipe", "inherit"] },
  );
  const replies = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  const request = async (id: number, method: string, params?: unknown) => {
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    const reply = JSON.parse((await replies.next()).value);
    assert.equal(reply.id, id);
    return reply;
  };

  try {
    const init = await request(1, "initialize", { protocolVersion: "2025-03-26", capabilities: {} });
    assert.equal(init.result.protocolVersion, "2025-03-26");
    assert.equal(init.result.serverInfo.name, "da-browser");
    assert.match(init.result.instructions, /never perform mutations/);
    // A notification gets no reply, so the next reply must belong to the next request.
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

    const listed = (await request(2, "tools/list")).result.tools as Array<Record<string, any>>;
    assert.deepEqual(listed.map((tool) => tool.name), BROWSER_TOOLS.map((tool) => tool.name));
    assert.equal(listed.find((tool) => tool.name === "browser_status")?.annotations.readOnlyHint, true);
    assert.equal(listed.find((tool) => tool.name === "browser_click")?.annotations.readOnlyHint, false);
    assert.equal(listed.find((tool) => tool.name === "browser_click")?.inputSchema.type, "object");

    const status = (await request(3, "tools/call", { name: "browser_status", arguments: {} })).result;
    assert.equal(status.content[0].type, "text");
    assert.match(status.content[0].text, /agent-browser/);

    const missing = (await request(4, "tools/call", { name: "browser_click", arguments: {} })).result;
    assert.equal(missing.isError, true);
    assert.match(missing.content[0].text, /requires ref/);

    assert.equal((await request(5, "nope/method")).error.code, -32601);
  } finally {
    server.stdin.end();
    await new Promise((resolve) => server.once("exit", resolve));
  }
});

test("the terminal guard refuses raw CDP attaches and nothing else", () => {
  const payload = (CommandLine: string) => JSON.stringify({ toolCall: { name: "run_command", args: { CommandLine } } });
  assert.equal(guardDecision(payload("agent-browser --cdp 9222 open https://example.com")).decision, "deny");
  assert.equal(guardDecision(payload("cd app && agent-browser connect 9222")).decision, "deny");
  assert.equal(guardDecision(payload("agent-browser --version")).decision, "allow");
  assert.equal(guardDecision(payload("npm test")).decision, "allow");
  assert.equal(guardDecision("not json").decision, "deny");
});

test("the Antigravity rule carries every shared guideline", () => {
  const rule = read("rules/da-browser.md");
  assert.match(rule, /^---\ntrigger: always_on\n/);
  for (const guideline of BROWSER_GUIDELINES) assert.ok(rule.includes(guideline), `rule is missing: ${guideline.slice(0, 60)}`);
});

test("every manifest and the MCP server report the same version", () => {
  const version = JSON.parse(read("package.json")).version;
  assert.equal(JSON.parse(read(".claude-plugin/plugin.json")).version, version);
  assert.equal(JSON.parse(read(".antigravity-plugin/plugin.json")).version, version);
  assert.ok(read("antigravity/mcp-server.ts").includes(`version: "${version}"`));
});
