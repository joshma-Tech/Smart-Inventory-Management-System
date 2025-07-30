Absolutely bro! Here’s a complete but clean explanation of how your Kafka Broker Service works in this system — step by step — with all ports, data flow, and precautions.

⸻

🔥 Kafka Broker Service – Full System Notes (KRaft Mode)

⸻

✅ 1. What We’re Using

Component	Purpose
Kafka (KRaft)	Distributed message broker (no ZooKeeper)
Docker Compose	Starts all brokers as containers
start.sh	Loads env, formats broker if needed, starts it
server.properties	Kafka config for each broker
Volumes	Keeps data and .env persistent across runs
LAN/WAN IPs	Used to access brokers inside and outside VPN
KAFKA_CLUSTER_ID	Unique ID to keep brokers in same cluster


⸻

📦 Folder/Volume Summary

Name	Purpose
/kafkaX/data/	Stores logs and metadata (meta.properties)
/kafkaX/config/	Holds server.properties for each broker
/app/env/.env	Contains WAN IPs + admin config
/app/cluster_env/.env	Contains KAFKA_CLUSTER_ID


⸻

🌐 Network Flow (LAN vs WAN)

Type	Listener Port	Purpose
LAN	9092	Used for broker-to-broker traffic and local apps
Controller	9093, 9094, 9095	Used for KRaft controller quorum
WAN	(no exposed port)	Used for hostname fallback only if client is outside VPN
Extra	PLAINTEXT protocol used by default (can be secured later)	

LAN IP Example:

BROKER1_LAN = 192.168.1.5:19092

WAN Example:

BROKER1_WAN = kafka1.example.com

These go into:

KAFKA_BOOTSTRAP_LAN = BROKER1_LAN,BROKER2_LAN,BROKER3_LAN
KAFKA_BOOTSTRAP_WAN = BROKER1_WAN,BROKER2_WAN,BROKER3_WAN


⸻

⚙️ What Happens on Startup?
	1.	Docker container starts
	2.	start.sh is executed
	3.	It loads .env files for WAN/LAN/CLUSTER_ID
	4.	If /data/meta.properties not present → calls kafka-storage.sh format
	5.	Kafka broker starts with:
	•	Role: broker,controller
	•	Listeners: PLAINTEXT://:9092, CONTROLLER://:9093
	•	Voters: All 3 brokers

⸻

📢 How Brokers Talk (Controller Quorum)

controller.quorum.voters = 
  1@kafka1:9093,
  2@kafka2:9094,
  3@kafka3:9095

All brokers are:
	•	Controllers and brokers at the same time
	•	If 1 fails, other 2 keep running

⸻

⚠️ Precautions
	1.	NEVER Duplicate Cluster ID
	•	Only one unique KAFKA_CLUSTER_ID per cluster
	•	If reused → conflict or corruption
	2.	ALWAYS Mount Volumes
	•	Don’t lose /data/ or .env or you’ll reset config
	3.	Firewall Rules
	•	Allow ports 9092, 9093, 9094, 9095 only inside VPN
	•	Block WAN or public IP access
	4.	No Internet Exposure
	•	Kafka is not safe to expose
	•	Use site-to-site VPN for cross-branch connection
	5.	Don’t Change node.id
	•	Each broker must keep its node.id unique and consistent

⸻

🛠️ Fixing Common Issues

Issue	Fix
Accidental Cluster ID reuse	Delete meta.properties, reformat with a new Cluster ID
Broker won’t start	Check ports, .env values, and ensure logs folder is mounted
Wrong LAN IP showing	Fix getLanIP() logic manually in setup.js or enter manually
Connection refused	Check firewall, Docker IP bridge, or advertised.listeners mismatch
Misconfigured controller quorum	Must match exactly on all brokers with correct ports/node IDs


⸻

🔄 Resetting a Broker (If corrupted)

rm -rf ./kafka1/data/*
docker run --rm \
  -v ./kafka1/config:/opt/kafka/config \
  -v ./kafka1/data:/opt/kafka/data \
  -v kafka_cluster_env:/app/cluster_env \
  bitnami/kafka \
  sh -c '. /app/cluster_env/.env && kafka-storage.sh format --ignore-formatted --config /opt/kafka/config/server.properties --cluster-id=$KAFKA_CLUSTER_ID'

Then restart the stack.

⸻

🧪 Testing Cluster Health

docker exec -it kafka1 kafka-topics.sh --bootstrap-server localhost:9092 --list

Or test from another machine:

kafka-console-producer.sh --bootstrap-server kafka1:9092


⸻

✅ Conclusion

This Kafka Broker Service:
	•	Uses persistent volumes (even on USB)
	•	Is portable, secure, and production-ready
	•	Avoids ZooKeeper using KRaft mode
	•	Supports VPN-only access with LAN/WAN separation
	•	Can be managed easily with .env and start.sh

⸻

Let me know if you want a Markdown version, Figma architecture, or flow diagram of this entire Kafka stack.


Ahh yes bro, you’re absolutely right 💯 — you customized the ports for your Kafka setup. Here’s the correct breakdown of your LAN and WAN ports:

⸻

🔁 Kafka KRaft Broker – Port Breakdown (Your Custom Setup)

🔷 LAN Ports (Used inside VPN / local Docker network)

Broker	LAN Listener Port	Purpose
Kafka1	19092	Client connection (PLAINTEXT)
Kafka2	19093	Client connection
Kafka3	19094	Client connection
Kafka1	9093	Controller (KRaft)
Kafka2	9094	Controller
Kafka3	9095	Controller

📌 These are only used inside the Docker bridge network or VPN.
🛑 Don’t expose these outside your LAN.

⸻

🟡 WAN Ports (Used only if remote clients connect via VPN)

Broker	WAN Listener Port	Purpose
Kafka1	29092	External fallback (PLAINTEXT)
Kafka2	29093	External fallback
Kafka3	29094	External fallback

✅ These values are defined in .env as:

BROKER1_LAN=192.168.x.x:19092
BROKER1_WAN=kafka1.example.com:29092

But you never expose WAN ports directly to the internet — use:
	•	✅ Site-to-site VPN (e.g. pfSense IPsec)
	•	✅ Internal DNS like kafka1.hq.lan

⸻

✅ Final Listener Summary

Broker	LAN Port	WAN Port	Controller Port	Notes
Kafka1	19092	29092	9093	Docker / local use
Kafka2	19093	29093	9094	
Kafka3	19094	29094	9095	


⸻

⚙️ Precautions
	•	🔒 Block WAN access to 19092–19094 and 9093–9095
	•	✅ Allow only VPN IP ranges to access 29092–29094 if needed
	•	🚫 No public IP or port forwarding — use VPN or SSH tunnel only
	•	📁 start.sh and server.properties should load these ports dynamically using .env

⸻

Let me know if you want me to:
	•	Generate sample server.properties config,
	•	Show updated start.sh logic for these ports,
	•	Or create a firewall rule chart for pfSense.






  Here’s a cheat sheet of the most useful commands for managing your Docker-based Kafka KRaft 3-broker setup, including cluster formatting, status, logs, and fixes:

⸻

🧠 Cluster ID (One-time per setup)

Generate new Kafka cluster ID:

docker run --rm bitnami/kafka kafka-storage.sh random-uuid


⸻

🔁 Format Brokers (KRaft Metadata Init)

Run once per broker before first launch (or after clearing metadata)

docker run --rm \
  -v "$PWD/kafka1/data:/opt/kafka/data" \
  -v "$PWD/kafka1/config/server.properties:/etc/kafka/kafka.properties" \
  -v kafka_cluster_env:/app/cluster_env \
  bitnami/kafka \
  sh -c '. /app/cluster_env/.env && kafka-storage.sh format --ignore-formatted --cluster-id=$KAFKA_CLUSTER_ID --config /etc/kafka/kafka.properties'

Repeat for kafka2, kafka3 with correct paths.

⸻

🚀 Start Kafka Cluster

docker compose up --build -d


⸻

🛑 Stop Cluster

docker compose down

To stop + remove all volumes (clean slate):

docker compose down -v


⸻

🧪 Check Running Containers

docker ps


⸻

📜 View Logs (per broker)

docker compose logs kafka1 --tail=100
docker compose logs kafka2 --tail=100
docker compose logs kafka3 --tail=100


⸻

🔧 Reset Corrupted Broker (Delete Metadata)

rm -rf kafka1/data/meta.properties

Then re-run format command for that broker.

⸻

📄 Inspect .env Files (mounted volume)

docker volume inspect usb-root_setup_env
docker volume inspect kafka_cluster_env


⸻

🧹 Clean Docker Networks/Volumes (if stuck)

docker network prune
docker volume prune


⸻

🔄 Rebuild Image Only (no start)

docker compose build


⸻

🔐 pfsense firewall tips

Action	Description
Allow ports 9093–9095	For controller quorum (internal only)
Allow 19092–19094 (LAN)	For Docker bridge / HQ LAN access
Allow 29092–29094 (WAN)	For remote site via VPN only
Block public access	Never expose ports on public WAN IP


⸻

Want me to turn this into a downloadable PDF or Markdown cheat sheet?