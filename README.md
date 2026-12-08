# da browser

Let [Claude Code](https://code.claude.com), [pi](https://github.com/earendil-works/pi) and [Google Antigravity](https://antigravity.google) work in your own signed-in Arc or Chromium. Run several sessions in parallel, each with its own tab, while you keep using yours.

<p align="center">
  <img src="assets/readme/demo.gif" alt="An agent clicks Wikipedia's search box along a curved pointer path, types Web browser, opens the article and scrolls. A coral glow edges the page it controls." width="800" />
</p>

## One browser, a whole team

<p align="center">
  <img src="assets/readme/tabs.svg" alt="One browser, a whole team. pi tests sign-up in its own tab, with a blue pointer favicon and blue page glow. Three Claude Code sessions use separate tabs to review the UI, check accessibility and research an API, marked with coral pointer-and-sparkle favicons. Your Gmail, Figma, Linear and Docs tabs stay yours." width="800" />
</p>

<table>
  <tr>
    <td width="50%" valign="top"><b>Already signed in</b><br>It drives your real browser, so dashboards, inboxes and admin panels just work. No logging in again, no copied cookies.</td>
    <td width="50%" valign="top"><b>One tab each</b><br>Run several Claude Code, pi and Antigravity sessions together. Every session is pinned to its own tab. Close that tab and the agent stops safely.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Easy to spot</b><br>Blue for pi, coral for Claude Code, green for Antigravity. Each controlled page gets a matching edge glow and pointer favicon. Claude Code's pointer has a sparkle.</td>
    <td width="50%" valign="top"><b>Moves like a person</b><br>Clicks and drags travel a curved, eased path, so hover menus open on the way and pointer-path bot checks see real movement.</td>
  </tr>
</table>

## Install

**Claude Code** (2.1.287 or newer)

```bash
claude plugin marketplace add Jeecabs/da-browser
claude plugin install da-browser@da-browser
```

Restart Claude Code afterwards so the tools load.

**pi**

```bash
pi install https://github.com/Jeecabs/da-browser
```

**Google Antigravity** (app, CLI or IDE)

```bash
agy plugin install https://github.com/Jeecabs/da-browser
agy plugin list
```

Start a new conversation afterwards. It runs the tools as a local Node process, so it needs Node 22.6 or newer and does not carry over to Remote Agents.

**All three need** [agent-browser](https://agent-browser.dev) 0.45.0 or newer. Older versions are refused with a message telling you to upgrade.

```bash
npm install -g agent-browser@latest
agent-browser --version
```

**Start your browser with remote debugging.** Quit it first: a browser that is already running ignores the flag.

```bash
open -na "Arc" --args --remote-debugging-port=9222
```

For Chromium, swap the app name.

Then run `/browser connect` in Claude Code or pi, or just ask your agent to use the browser. `/browser status` (the `browser_status` tool in Antigravity) shows whether the port is listening and which agent-browser version was found.

### Update

```bash
# Claude Code, then restart it
claude plugin marketplace update da-browser
claude plugin update da-browser@da-browser

# pi
pi update https://github.com/Jeecabs/da-browser

# Antigravity: install again over the top, then start a new conversation
agy plugin install https://github.com/Jeecabs/da-browser

# agent-browser, when da-browser asks for a newer one
npm install -g agent-browser@latest
```

Update da-browser and agent-browser together. A new agent-browser can change flags an old da-browser still sends, and a new da-browser refuses an agent-browser below its minimum.

## Ask for things like

- "Open localhost:3000 and check the latest UI changes."
- "Sign up on localhost:3000 with a test email and record a video of it."
- "What's unread in my Slack?"
- "Run an accessibility audit on our pricing page."
- "Why is this page slow? Check its web vitals."
- "Record this site's API calls and build me a client for them."

## Recordings you can skim

`browser_record` films the agent's tab with the cursor drawn in, and can save a contact sheet next to the video: one picture of the moments the page changed, with the changes boxed.

<p align="center">
  <img src="assets/readme/contact-sheet.png" alt="Contact sheet of the demo take: Wikipedia's main page, the search suggestions for Web browser, the article and its scroll, each changed region boxed in red." width="800" />
</p>

## Tools

28 tools, the same in every host. Full reference in [docs/tools.md](docs/tools.md).

| To | Use |
| --- | --- |
| See the page | `browser_snapshot` `browser_read` `browser_get` `browser_is` `browser_checkpoint` |
| Act on it | `browser_click` `browser_find` `browser_fill` `browser_select` `browser_press` `browser_scroll` |
| Get around | `browser_open` `browser_nav` `browser_tab` `browser_wait` |
| Capture | `browser_record` `browser_har` `browser_trace` `browser_cookies` |
| Debug and audit | `browser_debug` `browser_eval` `browser_react` `browser_a11y` `browser_vitals` |
| Set up | `browser_connect` `browser_status` `browser_set` `browser_command` |

In Claude Code and pi, `/browser connect [port|obscura]`, `/browser status` and `/browser cleanup` run without starting a turn.

## Skills

- **`slack`** reads your Slack web app (unreads, mentions, threads, search) and sends only after checking the destination.
- **`derive-client`** records a site once, then writes a standalone client that calls its API directly, so repeat work skips the browser.

## Settings

| Variable | Default | Change it to |
| --- | --- | --- |
| `PI_BROWSER_PORT` | `9222` | Another remote debugging port |
| `DA_BROWSER_INPUT_MODE` | `human` | `instant` for 40ms clicks instead of about a second, or `smooth` for a straight 200ms glide |
| `PI_BROWSER_CONTROL_BANNER` | on | `0` to hide the edge glow and favicon, for clean demo videos (screenshots already leave the glow out) |

## Good to know

- It's your browser, signed in as you. Agents act only when you ask, but whatever they do, they do as you.
- HAR captures can hold cookies, auth headers and response bodies. Look before you share one.
- In Claude Code and Antigravity, running `agent-browser --cdp` straight from the terminal is refused, because it would skip the tab pin.
- Screenshots, recordings and other captures land in your temp folder, under `da-browser/`.

## Development

```bash
pnpm install
pnpm check
pnpm test
claude plugin validate .
agy plugin validate .
```

`pnpm test:e2e` launches a throwaway browser to check that sessions stay on their own tabs. How it's built, and the words it uses, are in [CONTEXT.md](CONTEXT.md).

<p align="center">
  <img src="assets/da-browser.png" alt="Tabby cat reaching for a cursor in a browser window" width="140" />
</p>
