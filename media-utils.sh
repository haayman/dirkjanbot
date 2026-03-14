#!/bin/bash

# Shared function to update media description on Mastodon
# Usage: update_media_description <api_url> <bearer_token> <post_id> <media_id> <description>

update_media_description() {
    local api="$1"
    local bearer="$2"
    local post_id="$3"
    local media_id="$4"
    local description="$5"
    
    if [ -z "$api" ] || [ -z "$bearer" ] || [ -z "$post_id" ] || [ -z "$media_id" ] || [ -z "$description" ]; then
        echo "Error: update_media_description requires api, bearer, post_id, media_id, and description"
        return 1
    fi
    
    # Fetch the current post to get the status text
    local post=$(curl -sS -H "Authorization: Bearer $bearer" "$api/statuses/$post_id")
    local status_text=$(echo $post | jq -r '.content | gsub("<[^>]*>"; "")')
    
    # Get all media IDs from the post
    local media_ids=$(echo $post | jq -r '.media_attachments[] | .id')
    
    # Build media_ids array for the payload
    local media_ids_json="["
    local first=true
    while IFS= read -r mid; do
        if [ ! -z "$mid" ]; then
            if [ "$first" = true ]; then
                media_ids_json="$media_ids_json\"$mid\""
                first=false
            else
                media_ids_json="$media_ids_json,\"$mid\""
            fi
        fi
    done <<< "$media_ids"
    media_ids_json="$media_ids_json]"
    
    # Build JSON payload for updating the post with media description
    local json_payload=$(jq -n \
      --arg status "$status_text" \
      --arg description "$description" \
      --arg id "$media_id" \
      --argjson media_ids "$media_ids_json" \
      '{
        status: $status,
        media_ids: $media_ids,
        media_attributes: [
          {
            id: $id,
            description: $description
          }
        ]
      }')
    
    # Update the status with the media description
    local result=$(curl -sS -w "\n%{http_code}" -X PUT "$api/statuses/$post_id" \
      -H "Authorization: Bearer $bearer" \
      -H "Content-Type: application/json" \
      -d "$json_payload")
    
    local http_code=$(echo "$result" | tail -n 1)
    local response_body=$(echo "$result" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        echo "✅ Media description updated successfully"
        echo "$response_body" | jq '.media_attachments[0].description'
        return 0
    else
        echo "❌ Failed to update media description (HTTP $http_code)"
        echo "$response_body" | jq '.'
        return 1
    fi
}
