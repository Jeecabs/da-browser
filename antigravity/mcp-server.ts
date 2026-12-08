// da-browser for Google Antigravity: the shared browser tools over a stdio MCP server.
// Antigravity plugins extend the agent through MCP, so this is the third host next to pi
// (src/index.ts) and the Claude Code mod (hooks/register.tsx). Zero dependencies: the
// server speaks the few JSON-RPC methods MCP needs, one JSON message per line.

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname } from "node:path";
import { createInterface } from "node:readline";

import { stopCapturesNow } from "../src/agent-browser.ts";
import { BROWSER_GUIDELINES, BROWSER_TOOLS, prepareBrowserInput } from "../src/browser-tools.ts";
import type { BrowserHost, ExecResult } from "../src/host.ts";
import { createBrowserState } from "../src/state.ts";
import { ANTIGRAVITY_FAVICON_HREF } from "./favicon.ts";

const SERVER = { name: "da-browser", version: "0.3.0" };
const FALLBACK_PROTOCOL = "2025-06-18";
/** Larger screenshots stay on disk; the result names the file instead. */
const MAX_INLINE_IMAGE_BYTES = 1_500_000;

// Antigravity gives an MCP server no conversation id, so each server process is its own
// session: one process, one daemon, one pinned tab.
const host: BrowserHost = {
  exec: (command, args, { timeout }) =>
    new Promise<ExecResult>((resolve) => {
      execFile(command, args, { timeout, maxBuffer: 256 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (!error) return resolve({ stdout, stderr, code: 0 });
        const code = typeof error.code === "number" ? error.code : 1;
        // A command that cannot start or is killed by the timeout reports as a failed run.
        resolve({ stdout: stdout ?? "", stderr: stderr || error.message, code, killed: error.killed });
      });
    }),
  async writeFile(path, text) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text, "utf8");
  },
  async writePrivateFile(path, text) {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(path, text, { mode: 0o600 });
    await chmod(path, 0o600); // writeFile's mode only applies when it creates the file
  },
  async ensureDir(path) {
    await mkdir(path, { recursive: true });
  },
  cwd: process.cwd(),
  homeDir: homedir(),
  sessionId: randomUUID(),
  sessionPrefix: "ag",
  markerFaviconHref: ANTIGRAVITY_FAVICON_HREF,
  markerAccent: "green",
};
const state = createBrowserState(host.cwd);

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

async function callTool(name: string, args: unknown): Promise<{ content: Content[]; isError?: boolean }> {
  const spec = BROWSER_TOOLS.find((tool) => tool.name === name);
  if (!spec) return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  try {
    const result = await spec.run(host, state, prepareBrowserInput(spec, args ?? {}));
    const artifacts = result.artifacts ?? [];
    const text = [
      result.summary,
      result.contentText,
      artifacts.length ? `Files:\n${artifacts.map((file) => `  ${file}`).join("\n")}` : "",
    ].filter(Boolean).join("\n\n");
    const content: Content[] = [{ type: "text", text: text || "Done." }];
    // A checkpoint is taken to be looked at, so its screenshot rides along with the text.
    const shot = name === "browser_checkpoint" ? artifacts.find((file) => file.endsWith(".png")) : undefined;
    const size = shot ? (await stat(shot).catch(() => undefined))?.size : undefined;
    if (shot && size !== undefined && size <= MAX_INLINE_IMAGE_BYTES) {
      content.push({ type: "image", data: (await readFile(shot)).toString("base64"), mimeType: "image/png" });
    }
    return { content };
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: state.lastError }], isError: true };
  }
}

function send(message: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
}

async function handle(message: { id?: unknown; method?: string; params?: any }): Promise<void> {
  const { id, method, params } = message;
  // Notifications carry no id and get no answer.
  if (id === undefined || id === null) return;
  switch (method) {
    case "initialize":
      return send({
        id,
        result: {
          protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : FALLBACK_PROTOCOL,
          capabilities: { tools: {} },
          serverInfo: SERVER,
          instructions: BROWSER_GUIDELINES.join("\n"),
        },
      });
    case "ping":
      return send({ id, result: {} });
    case "tools/list":
      return send({
        id,
        result: {
          tools: BROWSER_TOOLS.map((tool) => ({
            name: tool.name,
            title: tool.label,
            description: tool.description,
            inputSchema: tool.parameters,
            annotations: { title: tool.label, readOnlyHint: tool.readOnly === true },
          })),
        },
      });
    case "tools/call":
      return send({ id, result: await callTool(String(params?.name), params?.arguments) });
    default:
      return send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

// One call at a time: the tools share a pinned tab, so parallel calls would interleave.
let queue: Promise<void> = Promise.resolve();
const lines = createInterface({ input: process.stdin });
lines.on("line", (line) => {
  if (!line.trim()) return;
  let message: any;
  try {
    message = JSON.parse(line);
  } catch {
    return send({ id: null, error: { code: -32700, message: "Parse error" } });
  }
  queue = queue.then(() => handle(message)).catch((error) => {
    send({ id: message?.id ?? null, error: { code: -32603, message: error instanceof Error ? error.message : String(error) } });
  });
});

// A daemon that exits mid-take truncates the file, so finish captures before leaving.
let closing = false;
async function shutdown(): Promise<void> {
  if (closing) return;
  closing = true;
  await queue.catch(() => {});
  await stopCapturesNow(host, state).catch(() => {});
  process.exit(0);
}
lines.on("close", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
