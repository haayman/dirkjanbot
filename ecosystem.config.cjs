require("dotenv").config();

module.exports = {
  apps: [
    {
      name: "dirkjanbot",
      script: "./.output/server/index.mjs",
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || 4004,
        MASTODON_API_BASE:
          process.env.MASTODON_API_BASE || "https://mstdn.social/api/v1",
        MASTODON_BEARER_TOKEN: process.env.MASTODON_BEARER_TOKEN,
      },
      watch: false,
      max_memory_restart: "1G",
    },
  ],
};
