import type { H3Event } from "h3";

export default defineEventHandler(async (event: H3Event) => {
  const postId = getRouterParam(event, "id");

  if (!postId || !/^\d+$/.test(postId)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid post ID",
    });
  }

  const config = useRuntimeConfig(event);
  const apiBase = config.mastodonApiBase;
  const bearerToken = config.mastodonBearerToken;

  if (!bearerToken) {
    throw createError({
      statusCode: 500,
      statusMessage: "Mastodon API token not configured",
    });
  }

  try {
    const fetchUrl = `${apiBase}/statuses/${postId}`;

    const post = await globalThis.fetch!(fetchUrl, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    }).then((r) => r.json());

    // Extract first media attachment
    if (!post.media_attachments || post.media_attachments.length === 0) {
      throw createError({
        statusCode: 404,
        statusMessage: "No media found in this post",
      });
    }

    const media = post.media_attachments[0];

    const result = {
      post_id: post.id,
      media_id: media.id,
      current_description: media.description || "",
      image_url: media.url,
      preview_url: media.preview_url,
      media_type: media.type,
      edited_at: post.edited_at,
    };

    console.log(`✓ GET /api/posts/${postId} - Success`);

    return result;
  } catch (error) {
    if (error instanceof Error && "statusCode" in error) {
      throw error;
    }
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fetch post from Mastodon",
    });
  }
});
