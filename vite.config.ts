import { defineConfig, type Plugin } from "vite";

import { injectUmamiScript } from "./tools/umami";

function umamiAnalytics(): Plugin {
  return {
    name: "umami-analytics",
    transformIndexHtml(html) {
      return injectUmamiScript(
        html,
        process.env.VITE_UMAMI_WEBSITE_ID,
        process.env.VITE_UMAMI_DOMAINS,
      );
    },
  };
}

export default defineConfig({
  plugins: [umamiAnalytics()],
  build: {
    rollupOptions: {
      external: [/^\/kit\//],
    },
  },
});
