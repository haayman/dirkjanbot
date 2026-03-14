#!/bin/bash

# https://www.mankier.com/package/html-xml-utils

# download todays image
html=$(curl -sS 'https://dirkjan.nl' 2>&-)

img=$(echo $html|hxnormalize -l 240|hxextract -x 'article.cartoon' -|head -n 1|grep -Po 'src="\K[^"]+')
curl $img > /tmp/dirkjan.png

# get the link to todays page
link=$(echo $html|hxclean|hxselect .active|grep -Po 'href="\K[^"]+')

if [ -z "$link" ]; then
    echo "No link found"
    exit 1
fi

message="${link} #dirkjan"

. $(dirname $0)/dirkjan.env
. $(dirname $0)/media-utils.sh

api="https://mstdn.social/api/v1"

# https://docs.joinmastodon.org/methods/media/
# upload the image to mastodon and fetch the id
id=$(curl -sS -F "file=@/tmp/dirkjan.png" $api/media -H "Authorization: Bearer $bearer" -H "Accept: application/json" | jq -r .id)

if [ -z "$id" ] || [ "$id" = "null" ]; then
    echo "Failed to upload image"
    exit 1
fi

# https://docs.joinmastodon.org/methods/statuses/#create
# post a new message with the generated image id
post_response=$(curl -sS -F media_ids[]=$id -F status="$message" $api/statuses -H "Authorization: Bearer $bearer")
post_id=$(echo $post_response | jq -r .id)

if [ -z "$post_id" ] || [ "$post_id" = "null" ]; then
    echo "Failed to create status"
    exit 1
fi

# Update the media description with a link to the alt-text editor
description="Vul de alt-text aan op https://dirkjanbot.nl/$post_id"

echo "Post created: $post_id"
echo "Setting alt-text: $description"

# Call shared function to update media description
# Parameters: api_url, bearer_token, post_id, media_id, description
update_media_description "$api" "$bearer" "$post_id" "$id" "$description"
