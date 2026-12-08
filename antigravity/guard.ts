// PreToolUse hook for Antigravity's run_command. Raw agent-browser over CDP skips the
// per-session pin and can take over another session's tab, so it is refused. Version
// checks and other non-attaching commands still run.

import { attachesAgentBrowserOverCdp } from "../src/agent-browser-args.ts";

const DENY =
  "da-browser: agent-browser over CDP from the terminal bypasses this session's pinned tab. Use the browser_* tools (browser_connect, browser_open, browser_snapshot, ...) instead.";

/** The hook's answer for one PreToolUse payload, as Antigravity sends it on stdin. */
export function guardDecision(payload: string): { decision: "allow" | "deny"; reason?: string } {
  try {
    const command = JSON.parse(payload)?.toolCall?.args?.CommandLine;
    return typeof command === "string" && attachesAgentBrowserOverCdp(command)
      ? { decision: "deny", reason: DENY }
      : { decision: "allow" };
  } catch {
    // A guard that cannot read its input refuses, rather than letting an unchecked command through.
    return { decision: "deny", reason: "da-browser: the terminal guard could not read the command, so it was refused." };
  }
}

if (process.argv[1]?.endsWith("guard.ts")) {
  let input = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => { input += chunk; });
  process.stdin.on("end", () => process.stdout.write(JSON.stringify(guardDecision(input))));
}
