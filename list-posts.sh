#!/bin/bash

# Load credentials
. $(dirname $0)/dirkjan.env

api="https://mstdn.social/api/v1"

# Get user ID
user_id=$(curl -sS -H "Authorization: Bearer $bearer" $api/accounts/verify_credentials | jq -r .id)

echo "Your recent posts:"
echo "================="

# Get recent statuses
curl -sS -H "Authorization: Bearer $bearer" "$api/accounts/$user_id/statuses?limit=10" | jq -r '.[] | "\(.id) | \(.created_at) | \(.content | gsub("<[^>]*>"; "") | gsub("&amp;"; "&") | gsub("&lt;"; "<") | gsub("&gt;"; ">"))"'
