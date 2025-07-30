#!/bin/bash

BOOTSTRAP_PATH="./volumes-bootstrap"
VOLUMES=()

# Dynamically find folders with .env
for dir in "${BOOTSTRAP_PATH}"/*; do
    if [ -d "$dir" ] && [ -f "$dir/.env" ]; then
        VOLUMES+=("$(basename "$dir")")
    fi
done

for VOLUME in "${VOLUMES[@]}"; do
    echo "🔍 Processing volume: $VOLUME"

    # Check if volume exists
    if docker volume inspect "$VOLUME" > /dev/null 2>&1; then
        read -p "⚠️  Volume '$VOLUME' exists. Overwrite its data? [y/N]: " CONFIRM
        if [[ "$CONFIRM" != "y" && "$CONFIRM" != "Y" ]]; then
            echo "❌ Skipping $VOLUME"
            echo "---------------------------------------"
            continue
        fi
        echo "♻️  Cleaning volume '$VOLUME'..."
        docker run --rm -v "${VOLUME}:/data" alpine sh -c "rm -rf /data/*"
    else
        echo "📦 Creating volume '$VOLUME'..."
        docker volume create "$VOLUME"
    fi

    # Copy .env
    SRC_ENV="${BOOTSTRAP_PATH}/${VOLUME}/.env"
    echo "📄 Copying .env to volume..."
    docker run --rm -v "${VOLUME}:/data" -v "$(pwd):/host" alpine cp "/host/${SRC_ENV}" /data/.env

    echo "✅ Done with $VOLUME"
    echo "---------------------------------------"
done