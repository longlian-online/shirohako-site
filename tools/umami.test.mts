import assert from "node:assert/strict";
import test from "node:test";

import { trackSiteEvent } from "../src/analytics.ts";
import { injectUmamiScript, umamiTrackingScript } from "./umami.ts";

const WEBSITE_ID = "a9defdf7-a434-4c66-93cf-f657a576e39a";
const HTML = "<head>\n<title>ShiroHako</title>\n</head>\n";

void test("skips script injection when websiteId is unset", () => {
  assert.equal(umamiTrackingScript(undefined), null);
  assert.equal(umamiTrackingScript("  "), null);
  assert.equal(injectUmamiScript(HTML, undefined), HTML);
});

void test("injects Umami script with data-exclude-search and optional data-domains", () => {
  assert.equal(
    injectUmamiScript(HTML, ` ${WEBSITE_ID} `, " ShiroHako.Online , , www.shirohako.online "),
    `<head>\n<title>ShiroHako</title>\n<script defer src="https://umami.longlian.online/script.js" data-website-id="${WEBSITE_ID}" data-exclude-search="true" data-domains="shirohako.online,www.shirohako.online"></script>\n</head>\n`,
  );
});

void test("rejects invalid websiteId or domain list", () => {
  assert.throws(() => umamiTrackingScript("not-a-uuid"), /VITE_UMAMI_WEBSITE_ID/);
  assert.throws(() => umamiTrackingScript(WEBSITE_ID, 'bad.com" onclick="alert(1)'), /VITE_UMAMI_DOMAINS/);
});

void test("trackSiteEvent emits safely and degrades silently when umami is absent", () => {
  assert.doesNotThrow(() => {
    trackSiteEvent("site_qq_copy", { source: "ticket_button" });
  });

  const calls: Array<{ event: string; data: unknown }> = [];
  (globalThis as unknown as { window: unknown }).window = {
    umami: {
      track(event: string, data?: unknown) {
        calls.push({ event, data });
      },
    },
  };
  try {
    trackSiteEvent("site_sandbox_action", { preset: "manga", action: "submit" });
    assert.deepEqual(calls, [
      {
        event: "site_sandbox_action",
        data: { preset: "manga", action: "submit" },
      },
    ]);
  } finally {
    delete (globalThis as unknown as { window?: unknown }).window;
  }
});
