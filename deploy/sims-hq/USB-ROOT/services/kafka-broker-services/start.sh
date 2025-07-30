#!/bin/bash

# ───────────────────────────────────────────────────────────────
# 🔄 Load environment (.env from setup-wizard)
# ───────────────────────────────────────────────────────────────
if [ -f /app/env/.env ]; then
  echo "✅ Loading WAN/DNS environment from /app/env/.env"
  set -a
    . /app/env/.env
  set +a
else
  echo "❌ .env file not found at /app/env/.env"
fi

# ───────────────────────────────────────────────────────────────
# 🔄 Load Kafka Cluster ID (for KRaft)
# ───────────────────────────────────────────────────────────────
if [ -f /app/cluster_env/.env ]; then
  echo "✅ Loading Kafka Cluster ID from /app/cluster_env/.env"
  set -a
    . /app/cluster_env/.env
  set +a
else
  echo "❌ Cluster ID .env not found at /app/cluster_env/.env"
fi

# ───────────────────────────────────────────────────────────────
# 🔧 Build advertised.listeners for this broker
# ───────────────────────────────────────────────────────────────
# env vars: BROKER${ID}_LAN, BROKER${ID}_WAN, KAFKA_BROKER_ID
LAN_VAR="BROKER${KAFKA_BROKER_ID}_LAN"
WAN_VAR="BROKER${KAFKA_BROKER_ID}_WAN"
LAN_ADDR=${!LAN_VAR}
WAN_ADDR=${!WAN_VAR}

# base: in-docker name
ADVERTISED_LISTENERS="DOCKER://kafka${KAFKA_BROKER_ID}:909${KAFKA_BROKER_ID}"

[ -n "$LAN_ADDR" ] && ADVERTISED_LISTENERS="${ADVERTISED_LISTENERS},LAN://$LAN_ADDR"
[ -n "$WAN_ADDR" ] && ADVERTISED_LISTENERS="${ADVERTISED_LISTENERS},WAN://$WAN_ADDR"

if [[ "$KAFKA_LISTENERS" == *"WAN://"* && -z "$WAN_ADDR" ]]; then
  echo "⚠️  WAN listener is enabled, but no BROKER${KAFKA_BROKER_ID}_WAN address set!"
fi

# controller listener
CONTROLLER_PORT=$((9092 + KAFKA_BROKER_ID))
ADVERTISED_LISTENERS="${ADVERTISED_LISTENERS},CONTROLLER://kafka${KAFKA_BROKER_ID}:${CONTROLLER_PORT}"
echo "🔧 Injected advertised.listeners: $ADVERTISED_LISTENERS"

# ───────────────────────────────────────────────────────────────
# 🔁 Replace placeholder in server.properties
# ───────────────────────────────────────────────────────────────
CONFIG="/opt/kafka/config/server.properties"
PLACE="__ADVERTISED_LISTENERS_${KAFKA_BROKER_ID}__"

TMP_CONFIG="/tmp/server.generated.properties"
sed "s|${PLACE}|${ADVERTISED_LISTENERS}|g" "$CONFIG" > "$TMP_CONFIG"
# ───────────────────────────────────────────────────────────────
# ⚙️  Format storage if first run
# ───────────────────────────────────────────────────────────────
# ⚙️ Format storage (first run only)
if [ ! -f /opt/kafka/data/meta.properties ]; then
  echo "⚙️ Formatting Kafka storage for KRaft..."
  bin/kafka-storage.sh format \
    --ignore-formatted \
    --config "$TMP_CONFIG" \
    --cluster-id "$KAFKA_CLUSTER_ID" \
    --initial-controllers="1@kafka1:9093,2@kafka2:9094,3@kafka3:9095"
fi

# ▶️  Start Kafka using the safe temp config
echo "🟢 Starting Kafka Broker (ID: $KAFKA_BROKER_ID)…"
exec bin/kafka-server-start.sh "$TMP_CONFIG"