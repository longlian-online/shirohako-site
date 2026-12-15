export type SiteCtaPosition = "nav" | "hero" | "footer";

export type SiteSandboxAction =
  | "switch_tab"
  | "claim"
  | "submit"
  | "abandon"
  | "reject"
  | "copy_roster"
  | "reset";

export interface SiteAnalyticsEventMap {
  site_qq_copy: {
    source: "ticket_button" | "closing_cta";
  };
  site_contact_click: {
    position: SiteCtaPosition;
  };
  site_github_click: {
    position: SiteCtaPosition;
  };
  site_sandbox_action: {
    preset: string;
    action: SiteSandboxAction;
  };
}

type UmamiPayload = Record<string, string | number | boolean>;

interface UmamiTracker {
  track?: (event: string, data?: UmamiPayload) => void;
}

declare global {
  interface Window {
    umami?: UmamiTracker;
  }
}

export function trackSiteEvent<K extends keyof SiteAnalyticsEventMap>(
  event: K,
  payload: SiteAnalyticsEventMap[K],
): void {
  if (typeof window === "undefined") return;
  const tracker = window.umami;
  if (!tracker?.track) return;
  try {
    tracker.track(event, { ...payload });
  } catch {
    // Ignore analytics errors so user interactions never break.
  }
}
