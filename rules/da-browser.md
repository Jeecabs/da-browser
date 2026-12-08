---
trigger: always_on
description: How to use da-browser's browser_* tools on the user's own signed-in browser.
---

# da-browser

The browser_* tools drive the user's own authenticated Arc or Chromium through agent-browser, on one strictly pinned tab per session.

- Element refs (@eN) come from snapshots. Elements that survive a same-document update keep their refs; a replaced element or a navigation invalidates them. Re-snapshot after navigation, or when an action on a ref fails.
- Prefer browser_find when the target has a role, label, text, placeholder, alt, title or testid; it saves a snapshot round-trip. It always performs its action; to look without acting, use browser_snapshot or browser_get.
- After browser_open, browser_nav or a submission the page is mid-load. Rely on waitMode networkidle (the default), or follow up with browser_wait on text, urlPattern, load or fn rather than plain milliseconds.
- This is the user's own signed-in browser: never perform mutations the user did not ask for.
- For quick churn that needs no login, such as checking local dev pages or public sites, browser_connect engine=obscura switches to a light headless browser that is signed out. browser_connect without engine switches back to the user's browser.
- On Obscura, a click, hover or browser_find action by @ref fails on most text links (agent-browser #2070), so click by CSS selector with browser_command ["click", "<selector>"] or open the link's URL. Typing into a React textarea crashes the page, and client-side navigation can leave it blank, so switch back to the user's browser for forms and reload with browser_open after a blank page.
- On tab_gone, strict isolation worked: the pinned tab closed and no other tab was adopted. Recover explicitly with browser_tab new, browser_tab list then switch by targetId, or browser_connect; do not retry blindly.
- Never drive agent-browser from the terminal with --cdp or connect; that bypasses the per-session tab pin.
