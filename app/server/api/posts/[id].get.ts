import type { H3Event } from "h3";

export default defineEventHandler(async (event: H3Event) => {
  console.log("\n=== GET /api/posts/[id] REQUEST STARTED ===");
  console.log("URL:", getRequestURL(event));
  console.log("Method:", getMethod(event));
  console.log("Request headers:", event.node.req.headers);

  const postId = getRouterParam(event, "id");
  console.log("Extracted postId from route params:", postId);

  if (!postId || !/^\d+$/.test(postId)) {
    console.log("ERROR: Invalid post ID format");
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid post ID",
    });
  }
  console.log("✓ Post ID validation passed");

  const config = useRuntimeConfig(event);
  const apiBase = config.mastodonApiBase;
  const bearerToken = config.mastodonBearerToken;
  console.log("Config loaded:", { apiBase, bearerTokenExists: !!bearerToken });

  if (!bearerToken) {
    console.log("ERROR: No bearer token configured");
    throw createError({
      statusCode: 500,
      statusMessage: "Mastodon API token not configured",
    });
  }
  console.log("✓ Bearer token exists");

  try {
    const fetchUrl = `${apiBase}/statuses/${postId}`;
    console.log("Making Mastodon API request to:", fetchUrl);
    const response = await fetch(fetchUrl, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    });
    console.log(
      "Mastodon API response status:",
      response.status,
      response.statusText,
    );

    if (!response.ok) {
      console.log("ERROR: Mastodon API returned non-OK status");
      throw createError({
        statusCode: response.status,
        statusMessage: `Mastodon API error: ${response.statusText}`,
      });
    }

    const post = await response.json();
    console.log(
      "✓ Post data received. Media attachments count:",
      post.media_attachments?.length || 0,
    );

    // Extract first media attachment
    if (!post.media_attachments || post.media_attachments.length === 0) {
      console.log("ERROR: No media attachments found in post");
      throw createError({
        statusCode: 404,
        statusMessage: "No media found in this post",
      });
    }

    const media = post.media_attachments[0];
    console.log(
      "✓ First media extracted. Media ID:",
      media.id,
      "Type:",
      media.type,
    );

    const result = {
      post_id: post.id,
      media_id: media.id,
      current_description: media.description || "",
      image_url: media.url,
      preview_url: media.preview_url,
      media_type: media.type,
    };
    console.log("=== GET /api/posts/[id] SUCCESS ===");
    console.log("Response:", result);
    return result;
  } catch (error) {
    console.error("=== GET /api/posts/[id] EXCEPTION ===");
    console.error(
      "Error:",
      error instanceof Error ? error.message : String(error),
    );
    console.error("Full error:", error);
    if (error instanceof Error && "statusCode" in error) {
      throw error;
    }
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fetch post from Mastodon",
    });
  }
});
