# 🚀 EventHubSG

<p align="center">
  <a href="https://eventhubsg.lovable.app" target="_blank" rel="noreferrer">
    <img src="https://img.shields.io/badge/Live-App-3B82F6?style=for-the-badge&logo=vercel&logoColor=white" alt="Live app" />
  </a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/TanStack-FF4D4D?style=for-the-badge&logo=tanstack&logoColor=white" alt="TanStack" />
  <img src="https://img.shields.io/badge/AI-Enabled-8B5CF6?style=for-the-badge&logo=openai&logoColor=white" alt="AI enabled" />
</p>

EventHubSG is a Singapore-focused event discovery and planning platform for curated tech, finance, AI, and startup events. It aggregates listings from multiple sources, normalizes them into a single quality-controlled event model, filters noise, and presents them in a polished experience built for browsing, saving, and planning attendance.

The app is designed to balance discoverability, trust, and operational resilience. It keeps scraping and AI processing behind authenticated or internal flows, protects personal attendance data behind secure access, and provides a stable calendar feed for subscribers.

## 🌐 Live app

- App: https://eventhubsg.lovable.app
- Lovable project: https://lovable.dev

## ✨ Why EventHubSG

Singapore’s event scene is fragmented across multiple platforms and formats. EventHubSG unifies listings from sources such as Luma, Eventbrite, and Meetup into one view, while enforcing product rules that keep the catalog relevant:

- 🇸🇬 Singapore-focused discovery and filtering
- 🧠 AI-powered classification for Tech, Finance, and AI events
- 🧹 Noise filtering to remove unrelated or low-signal listings
- 🏷️ Deduplication and normalization into a common event schema
- 🔒 Privacy-aware user and attendance handling
- 📅 Reliable ICS / Webcal feed generation for subscriptions

## 📸 Interface preview

<p align="center">
  <img src="https://via.placeholder.com/1400x800.png?text=EventHubSG+Dashboard+Preview" alt="EventHubSG dashboard preview" width="1200" />
</p>

> The repository does not currently include checked-in app screenshots, so this section uses a branded preview placeholder. Replace it with a real captured interface image when available.

## 🧩 Core features

- Multi-source event ingestion from Luma, Eventbrite, and Meetup
- AI-assisted categorization and relevance filtering
- Cross-platform deduplication and normalization
- Singapore-only discovery logic and source quality heuristics
- Public calendar feed generation in ICS format
- Event detail enrichment with host metrics, venue details, and direct RSVP links
- User-specific saved plans, attendance tracking, and personalized reminders
- Resilient, production-minded feed and ingestion flows

## 🏗️ Platform approach

The project is built with a modern TypeScript stack and a resilient app architecture:

- Frontend: React + Vite + TanStack Start
- Styling: Tailwind CSS
- Data and auth: Supabase
- AI integration: OpenAI-compatible model calls via the AI SDK
- UI primitives: Radix UI + Lucide icons + Motion

Key operational principles in the implementation:

- scraping and ingestion are triggered via authenticated or service-role-only routes
- public feed endpoints remain stable and fail safely
- sensitive attendance and source-specific data are not exposed publicly
- internal operational status stays separate from frontend user-facing UI

## 🛠️ Tech stack

- TypeScript
- React
- Vite
- TanStack Router / TanStack Start
- Tailwind CSS
- Supabase
- OpenAI / AI SDK
- Radix UI
- Lucide
- Motion

## 📁 Project structure

A few important areas in the repository:

- `src/lib/ingest.server.ts` — core event ingestion pipeline
- `src/lib/ics.server.ts` — calendar feed generation
- `src/routes` — file-based routes and app shell
- `src/components` — reusable UI building blocks
- `src/integrations` — external service integrations
- `src/lib` — shared utilities and server logic

## 🚀 Local development

Requirements:

- Node.js 18+
- npm

Install and run:

```bash
git clone <this-repository-url>
cd eventhubsg
npm install
npm run dev
```

Then open the local application in your browser:

```text
http://localhost:5173
```

## 🔐 Security and privacy

EventHubSG is designed with a few privacy and operational principles:

- no public exposure of internal scrape failures
- no public access to raw private registration data
- no public sharing of personal attendance records
- no exposure of private scheduler or operational tokens
- strict separation between service-role operations and user-facing app data

## 🤝 Contributing

Contributions are welcome if they improve:

- event quality and relevance
- system reliability
- privacy and security
- user experience and performance

Please keep changes targeted and aligned with the project’s Singapore-only discovery model and source-quality safeguards.

## 📌 Notes

This repository is optimized for a Singapore-focused event discovery use case and should be adapted carefully for other cities or markets.

---

Built for discovery, filtering, and reliable event planning. 📍✨
