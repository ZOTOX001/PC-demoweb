# Brand Name — Custom Gaming PC Builder & Hardware Storefront Platform

A demo hardware storefront and custom gaming PC builder built with the Next.js App Router.

## Key Capabilities

- **Demo storefront** with indicative prices, prebuilt systems, reviews, wishlists, comparison, and a quotation basket.
- **Deterministic PC Builder & Compatibility Engine (`/store/[slug]/builder`)**: Pure TypeScript engine (`lib/compatibility-engine.ts`) with automated Vitest unit tests checking CPU↔Motherboard sockets & chipset generations, DDR4/DDR5 RAM slots & max capacity, Motherboard/GPU/Cooler case clearances, PSU wattage (+30% headroom) & GPU power connectors, M.2/SATA port limits, and non-blocking iGPU/cooler advisories. Includes live FPS estimates, workload ratings, bottleneck alerts, upgrade notes, budget optimizer, shareable URLs, PDF export, and pickup bookings.
- **Guided PC Finder (`/store/[slug]/find-my-pc`)**: Uses Gemini via `@google/genai` on the server, with one retry on transient errors. Supports both Guided Form and Free-Text Chat modes, uses listed components with indicative prices and validates recommendations through the Compatibility Engine.
- **Seller Studio (`/seller`)**: Store-scoped analytics, low-stock alerts, inventory CRUD, bulk CSV import with per-row error reporting, mandatory-spec catalog part creation, prebuilt PC management, order status progression, printable GST tax invoices, pickup bookings, and store settings.
- **Super Admin Console (`/admin`)**: Store approval/suspension, subscription plan management, global parts catalog duplicate merger, and live compatibility reference data matrices.

## Local Setup & Commands

```bash
bun install --frozen-lockfile
npm run dev        # Runs Next.js App Router on http://localhost:3000
node node_modules/vitest/vitest.mjs run     # Runs the pure TypeScript Compatibility Engine unit test suite
npm run build      # Verifies production TypeScript & Next.js build
```

## Pre-Seeded Demo Accounts

A local JSON file database (`data/gamingpcwala-db.json`) seeds automatically on first run with the demo storefront, 60+ hardware parts across all categories, signature prebuilt PCs, and demo accounts (also available as one-click sign-in buttons inside the Sign In modal):

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@example.com` | `admin1234` |
| Customer | `customer@example.com` | `customer1234` |

## Find My PC setup

Add a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) to the ignored .env.local file as `GEMINI_API_KEY`. Restart the dev server. Do not use a NEXT_PUBLIC_ prefix. The default model is `gemini-3.1-flash-lite`. Set `GEMINI_MODEL` only to change it. Check your project’s model access and quota before a presentation.

Open /find-my-pc and try both a guided gaming request and a chat with a budget. Confirm that a recommendation opens in the builder. When Gemini is unavailable or produces no usable build, the page labels local matches. Local chat uses keywords and common Indian budget formats such as 85k and 1.2 lakh. It cannot evaluate individual game requirements. Custom recommendations must fit the budget including assembly. The builder receives the selected parts, assembly choice and budget.

For the demo on this machine, run `npm run dev -- --hostname localhost --port 3001`. Configure the business WhatsApp number in Admin → Settings. On a hosted demo, set `BUSINESS_WHATSAPP_NUMBER` with its country code as the fallback. Public quote forms open WhatsApp without sign-in or payment. Admin writes use the existing JSON database and require a writable, persistent filesystem. Replace demo credentials before exposing the admin dashboard publicly.

## Environment Variables

See `.env.example` for all supported server-side environment variables (`GEMINI_API_KEY`, `SESSION_SECRET`, optional `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`, optional `CLOUDINARY_URL`).
