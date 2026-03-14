// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  runtimeConfig: {
    mastodonApiBase:
      process.env.MASTODON_API_BASE || "https://mstdn.social/api/v1",
    mastodonBearerToken: process.env.MASTODON_BEARER_TOKEN || "",
  },

  vite: {
    server: {
      allowedHosts: true,
    },
  },
});
