import type { H3Event } from "h3";
import { escape as escapeHtml } from "xss";

export default defineEventHandler(async (event: H3Event) => {
  console.log("\n=== PUT /api/posts/[id]/media REQUEST STARTED ===");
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

  const body = await readBody(event);
  console.log("Request body received:", body);
  const { media_id, description } = body;
  console.log(
    "Extracted fields - media_id:",
    media_id,
    "description length:",
    description?.length,
  );

  if (!media_id || typeof description !== "string") {
    console.log(
      "ERROR: Missing or invalid fields. media_id:",
      !!media_id,
      "description type:",
      typeof description,
    );
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields: media_id, description",
    });
  }
  console.log("✓ Required fields validation passed");

  // Validate description length
  if (description.length > 1500) {
    console.log(
      "ERROR: Description exceeds 1500 characters. Length:",
      description.length,
    );
    throw createError({
      statusCode: 400,
      statusMessage: "Description exceeds 1500 characters",
    });
  }
  console.log("✓ Description length validation passed");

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
    // Sanitize description to prevent XSS
    // Remove HTML tags but keep text content
    const sanitizedDescription = sanitizeDescription(description);
    console.log(
      "Description sanitized. Original length:",
      description.length,
      "Sanitized length:",
      sanitizedDescription.length,
    );

    // Append the link
    const fullDescription = `${sanitizedDescription}\n\nVul de alt-text aan: https://dirkjanbot.nl/${postId}`;
    console.log(
      "Full description with link created. Length:",
      fullDescription.length,
    );

    const fetchUrl = `${apiBase}/statuses/${postId}`;
    console.log("Fetching current post from:", fetchUrl);
    const postResponse = await fetch(fetchUrl, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    });
    console.log(
      "Fetch current post response status:",
      postResponse.status,
      postResponse.statusText,
    );

    if (!postResponse.ok) {
      console.log("ERROR: Failed to fetch current post");
      throw createError({
        statusCode: postResponse.status,
        statusMessage: "Failed to fetch current post",
      });
    }

    const post = await postResponse.json();
    console.log(
      "✓ Current post data received. Content length:",
      post.content?.length || 0,
    );

    // Build the JSON payload for updating the post
    const updatePayload = {
      status: post.content,
      spoiler_text: post.spoiler_text || "",
      sensitive: post.sensitive || false,
      visibility: post.visibility || "public",
      media_ids: [media_id],
      media_attributes: [
        {
          id: media_id,
          description: fullDescription,
          focus: "0.00,0.00",
        },
      ],
    };
    console.log(
      "Update payload created:",
      JSON.stringify(updatePayload, null, 2),
    );

    // Update the post with new media description
    console.log("Sending PUT request to:", fetchUrl);
    const updateResponse = await fetch(fetchUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updatePayload),
    });
    console.log(
      "PUT response status:",
      updateResponse.status,
      updateResponse.statusText,
    );

    if (!updateResponse.ok) {
      const errorBody = await updateResponse.text();
      console.log(
        "ERROR: PUT request failed. Status:",
        updateResponse.status,
        "Error body:",
        errorBody,
      );
      throw createError({
        statusCode: updateResponse.status,
        statusMessage: `Mastodon API error: ${errorBody}`,
      });
    }
    console.log("✓ PUT request successful");

    const updatedPost = await updateResponse.json();
    const updatedMedia = updatedPost.media_attachments[0];
    console.log("✓ Updated post received. Media ID:", updatedMedia.id);

    const result = {
      success: true,
      media_id: updatedMedia.id,
      description: updatedMedia.description,
    };
    console.log("=== PUT /api/posts/[id]/media SUCCESS ===");
    console.log("Response:", result);
    return result;
  } catch (error) {
    console.error("=== PUT /api/posts/[id]/media EXCEPTION ===");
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
      statusMessage: "Failed to update post description",
    });
  }
});

/**
 * Sanitize description to prevent XSS
 * Removes HTML tags but preserves text content
 */
function sanitizeDescription(input: string): string {
  // Remove HTML tags
  let sanitized = input.replace(/<[^>]*>/g, "");

  // Escape HTML special characters
  sanitized = sanitized
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

  // Truncate to 500 chars
  return sanitized.substring(0, 500);
}
