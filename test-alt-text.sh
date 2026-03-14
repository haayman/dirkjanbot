#!/bin/bash

# Load credentials and shared functions
. $(dirname $0)/dirkjan.env
. $(dirname $0)/media-utils.sh

api="https://mstdn.social/api/v1"
post_id="116220277753819253"

echo "Fetching post details..."

# Get the post and extract media IDs
post=$(curl -sS -H "Authorization: Bearer $bearer" "$api/statuses/$post_id")

echo "Post content:"
echo $post | jq -r '.content | gsub("<[^>]*>"; "")'
echo ""

# Extract media attachments
echo "Media attachments:"
media_ids=$(echo $post | jq -r '.media_attachments[] | "\(.id) | type: \(.type)"')

if [ -z "$media_ids" ]; then
    echo "No media found in this post"
    exit 1
fi

echo "$media_ids"
echo ""

# Get the first media ID
media_id=$(echo $post | jq -r '.media_attachments[0].id')

if [ -z "$media_id" ] || [ "$media_id" = "null" ]; then
    echo "Failed to get media ID"
    exit 1
fi

# Update description with plain link (not markdown, since alt-text might not render markdown)
description="Vul de alt-text aan: https://dirkjanbot.nl/$post_id"

echo "Updating media description..."
echo "  Media ID: $media_id"
echo "  Description: $description"
echo ""

# Call shared function
update_media_description "$post_id" "$media_id" "$description"
