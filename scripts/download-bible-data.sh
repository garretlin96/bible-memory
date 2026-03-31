#!/bin/bash
mkdir -p src/data
echo "Downloading KJV Bible data..."
curl -L -o src/data/kjv.json https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json
echo "Done! $(wc -c < src/data/kjv.json) bytes downloaded."