# CrisisVerse AI — Dependency Security Report

## Frontend (`npm audit --omit=dev`)
- **Result:** `0 vulnerabilities` across production dependencies (`React 19.3.1`, `Three.js 0.188.0`, `Zustand 5.1.1`, `Lucide React 1.96.0`, `Framer Motion 15.0.3`).

## Backend (`.\mvnw.cmd dependency:tree`)
- **Core Stack:** Spring Boot `3.4.3`, Spring Security `6.4.3`, Spring Framework `6.2.3`, Jackson `2.18.2`, Flyway `10.20.1`, H2 `2.3.232`, JJWT `0.12.6`.
- **Limitation:** Offline/local Maven repository inspection only; no external CVE scanner (e.g., OWASP Dependency-Check NVD API) was run against external feeds.
