# CrisisVerse AI — Final Project Report

**Project Title:** CrisisVerse AI — AI-Powered Digital Twin and Gamified Disaster Response Optimization System  
**Tagline:** *Play to Save Lives. Think to Change the World.*  
**Version:** 1.0.0  
**Repository:** https://github.com/MOHAMMEDSHAZAN/CrisisVerse-AI

## 1. Executive Summary

CrisisVerse AI is an educational 3D disaster response strategy game and full-stack digital twin platform designed to model cascading urban emergencies, evacuation routing, and resource optimization. Across Phases 1–13, the system evolved from a local Three.js simulation into a multi-platform, containerized distributed system spanning:
- **3D Web & Simulation Engine:** React 19, TypeScript, Vite, Three.js / React Three Fiber, MapLibre GL, deterministic event-sourced simulation, 5 campaign missions, Bengaluru Indiranagar–Ulsoor digital twin (`bengaluru-indiranagar-v1`), Butterfly Effect Engine, Crisis Replay, Alternate Timelines, and Human vs AI Championship.
- **Enterprise Java Backend:** Java 21, Spring Boot 3.4.3, Flyway (V1–V11), PostgreSQL 16 + PostGIS 3.4, dual isolated Redis 7.4.12 (cache + security/JWT revocation), STOMP WebSockets for authoritative multiplayer, and a custom Java DSA optimization engine (11 endpoints).
- **Python AI & RL Engine:** Python 3.12, FastAPI, NumPy, CPU-only PyTorch, Gymnasium (`CrisisVerse-DisasterResponse-v0`), MaskablePPO training/evaluation pipeline, and experimental GNN/MAPPO/GRU/XAI modules.
- **Android Mobile App:** Kotlin + `WebViewAssetLoader` packaging the offline-capable 3D WebGL client (`com.crisisverse.ai`, `minSdk=26`, `targetSdk=35`).
