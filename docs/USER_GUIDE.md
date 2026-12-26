# CrisisVerse AI — User Guide

## Getting Started (Offline / Guest Mode)
1. Open the web app (or install `app-debug.apk` on Android).
2. Click **Start Mission** to enter the 5-mission campaign (*Operation Rising Waters*, *Faultline Protocol*, *Ember Cascade*, *Blackout Protocol*, *Chain Reaction*), or choose **Bengaluru Digital Twin** for the Indiranagar–Ulsoor map scenario.
3. Use the **Tactical HUD** to dispatch Ambulances, Fire Engines, Rescue Teams, Flood Pumps, and Grid Repair Crews to incident nodes.
4. Open **Algorithm Lab** to inspect Dijkstra/A*/Priority-Queue dispatch recommendations, **Butterfly Effect** to trace cascading hazards, and **Crisis Replay** to rewind checkpoints or branch **Alternate Timelines**.

## Cloud & Multiplayer Mode (Full-Stack Deployment)
1. Start the Docker Compose stack (`docker compose --env-file .env.production up -d --wait`) or local Spring Boot backend (`./mvnw spring-boot:run`).
2. Sign up or log in from the top bar to enable **Cloud Saves**, **Replay Persistence**, **Java Optimization Endpoints**, **Spatial Intelligence Lab**, and **WebSocket Multiplayer**.
