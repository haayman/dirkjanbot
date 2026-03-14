// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  runtimeConfig: {
    mastodonApiBase:
      process.env.MASTODON_API_BASE || "https://mstdn.social/api/v1",
    mastodonBearerToken: process.env.MASTODON_BEARER_TOKEN || "",
  },
  nitro: {
    host: "0.0.0.0",
    port: parseInt(process.env.PORT || "3000"),
    prerender: {
      crawlLinks: false,
    },
    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "linux.thuis",
      // "dirkjanbot.nl",
      // "www.dirkjanbot.nl",
    ],
  },
  vite: {
    server: {
      allowedHosts: ["localhost", "127.0.0.1", "dirkjanbot.nl", "linux.thuis"],
    },
    define: {
      "process.env.MASTODON_API_BASE": JSON.stringify(
        process.env.MASTODON_API_BASE,
      ),
      "process.env.MASTODON_BEARER_TOKEN": JSON.stringify(
        process.env.MASTODON_BEARER_TOKEN,
      ),
    },
  },
  // Vite+ specific configuration (staged linting)
  // Note: These are moved from vite.config.ts
  hooks: {
    "build:done": async () => {
      // Vite+ hooks would go here if needed
    },
  },
});
