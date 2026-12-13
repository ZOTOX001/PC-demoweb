# GamingPcWala — Custom Gaming PC Builder & Hardware Storefront Platform

GamingPcWala is a custom gaming PC builder, flagship Nehru Place (New Delhi) hardware storefront with insured pan-India delivery, and partner retailer network built on Next.js App Router.

## Key Capabilities

- **Flagship & Partner Storefronts (`/store/[slug]`)**: *GamingPcWala Flagship* (Nehru Place, New Delhi · Pan-India Insured Delivery) alongside independent partner storefronts (*VoltCraft Systems* Pune) with live INR stock counts, prebuilt systems, customer reviews, wishlists, side-by-side comparison (up to 3 items), and Razorpay / Pay-at-Store checkout.
- **Deterministic PC Builder & Compatibility Engine (`/store/[slug]/builder`)**: Pure TypeScript engine (`lib/compatibility-engine.ts`) with automated Vitest unit tests checking CPU↔Motherboard sockets & chipset generations, DDR4/DDR5 RAM slots & max capacity, Motherboard/GPU/Cooler case clearances, PSU wattage (+30% headroom) & GPU power connectors, M.2/SATA port limits, and non-blocking iGPU/cooler advisories. Includes live FPS estimates, workload ratings, bottleneck alerts, upgrade notes, budget optimizer, shareable URLs, PDF export, and pickup bookings.
- **Guided PC Finder (`/store/[slug]/find-my-pc`)**: Uses Gemini via `@google/genai` on the server, with one retry on transient errors. Supports both Guided Form and Free-Text Chat modes, strictly constrained to live in-stock store inventory, validated through the Compatibility Engine, and priced exclusively from real store rates.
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

A local JSON file database (`data/gamingpcwala-db.json`) seeds automatically on first run with GamingPcWala Flagship + VoltCraft Systems, 60+ hardware parts across all categories, signature prebuilt PCs, and demo accounts (also available as one-click sign-in buttons inside the Sign In modal):

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@gamingpcwala.in` | `admin1234` |
| Seller (GamingPcWala Flagship) | `seller@gamingpcwala.in` | `seller1234` |
| Seller (VoltCraft Systems) | `seller@voltcraft.in` | `seller1234` |
| Customer | `arjun@example.in` | `customer1234` |

## Find My PC setup

Add a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) to the ignored .env.local file as `GEMINI_API_KEY`. Restart the dev server. Do not use a NEXT_PUBLIC_ prefix. The default model is `gemini-3.1-flash-lite`. Set `GEMINI_MODEL` only to change it. Check your project’s model access and quota before a presentation.

Open /find-my-pc and try both a guided gaming request and a chat with a budget. Confirm that a recommendation opens in the builder. When Gemini is unavailable or produces no usable build, the page labels local matches. Local chat uses keywords and common Indian budget formats such as 85k and 1.2 lakh. It cannot evaluate individual game requirements. Custom recommendations must fit the budget including assembly. The builder receives the selected parts, assembly choice and budget.

For the demo on this machine, run `npm run dev -- --hostname localhost --port 3001`. Keep it local. Before public deployment replace the tracked JSON database and demo logins, configure persistent sessions, and verify payment completion on the server. The current checkout simulates payment.

## Environment Variables

See `.env.example` for all supported server-side environment variables (`GEMINI_API_KEY`, `SESSION_SECRET`, optional `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`, optional `CLOUDINARY_URL`).
