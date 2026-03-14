import type { H3Event } from "h3";

export default defineEventHandler(async (event: H3Event) => {
  const postId = getRouterParam(event, "id");

  if (!postId || !/^\d+$/.test(postId)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid post ID",
    });
  }

  const body = await readBody(event);
  const { media_id, description, edited_at: clientEditedAt } = body;

  if (!media_id || typeof description !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields: media_id, description",
    });
  }

  // Validate description length
  if (description.length > 1500) {
    throw createError({
      statusCode: 400,
      statusMessage: "Description exceeds 500 characters",
    });
  }

  const config = useRuntimeConfig(event);
  const apiBase = config.mastodonApiBase;
  const bearerToken = config.mastodonBearerToken;

  if (!bearerToken) {
    throw createError({
      statusCode: 1500,
      statusMessage: "Mastodon API token not configured",
    });
  }

  try {
    // Sanitize description to prevent XSS
    const sanitizedDescription = sanitizeDescription(description);

    // Append the link
    const fullDescription = `${sanitizedDescription}\n\nVul de alt-text aan: https://dirkjanbot.nl/${postId}`;

    const fetchUrl = `${apiBase}/statuses/${postId}`;
    const post = await globalThis.fetch!(fetchUrl, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    }).then((r) => r.json());

    // Strip HTML tags and decode entities to get plain text
    const plainTextContent = stripHtmlAndDecode(post.content);

    // Collect all media IDs including the one being updated
    const allMediaIds = post.media_attachments?.map((m) => m.id) || [];
    if (!allMediaIds.includes(media_id)) {
      allMediaIds.push(media_id);
    }

    // Build minimal payload - only update the media description and include required status field
    const updatePayload = {
      status: plainTextContent,
      media_ids: allMediaIds,
      media_attributes: [
        {
          id: media_id,
          description: fullDescription,
        },
      ],
    };

    // Check for concurrent modifications (optimistic concurrency control)
    if (clientEditedAt !== post.edited_at) {
      const currentMedia = post.media_attachments?.find(
        (m) => m.id === media_id,
      );
      const conflictResponse = {
        conflict: true,
        message:
          "Post was modified by someone else. Please review both versions.",
        server_version: {
          content: stripHtmlAndDecode(post.content),
          media_description: currentMedia?.description || "",
          edited_at: post.edited_at,
        },
        client_version: {
          content: description,
        },
      };

      console.log(`⚠ PUT /api/posts/${postId}/media - Conflict detected`);

      setResponseStatus(event, 409);
      return conflictResponse;
    }

    // Update the post with new media description
    const response = await globalThis.fetch!(fetchUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updatePayload),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw createError({
        statusCode: response.status,
        statusMessage: `Mastodon API error: ${errorBody}`,
      });
    }

    const updatedPost = await response.json();
    const updatedMedia = updatedPost.media_attachments?.[0];

    const result = {
      success: true,
      media_id: updatedMedia?.id || media_id,
      description: updatedMedia?.description || fullDescription,
    };

    console.log(`✓ PUT /api/posts/${postId}/media - Success`);

    return result;
  } catch (error) {
    if (error instanceof Error && "statusCode" in error) {
      throw error;
    }
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to update post description",
    });
  }
});

/**
 * Strip HTML tags and decode entities to get plain text
 */
function stripHtmlAndDecode(html: string): string {
  // First decode HTML entities
  let text = html
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

  // Remove HTML tags
  text = text.replace(/<[^>]*>/g, "");

  // Clean up extra whitespace
  text = text.trim();

  return text;
}

/**
 * Sanitize description to prevent XSS
 * Decodes HTML entities and removes HTML tags but preserves text content
 */
function sanitizeDescription(input: string): string {
  // First, decode HTML entities
  let decoded = input
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

  // Remove HTML tags
  let sanitized = decoded.replace(/<[^>]*>/g, "");

  // Trim whitespace
  sanitized = sanitized.trim();

  // Truncate to 500 chars
  return sanitized.substring(0, 500);
}
