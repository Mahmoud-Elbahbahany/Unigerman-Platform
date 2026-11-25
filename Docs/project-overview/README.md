# UniGerman Platform — Complete Website & Hierarchy Audit Report

> **Target Website:** [https://unigerman.education/](https://unigerman.education/)  
> **Audited By:** Antigravity AI  
> **Verification Status:** 100% Verified via Live Headless Browser Traversal  
> **Date:** November 2026  
> **Entity:** UniGerman Egypt (عربي: يوني جيرمان مصر)  
> **Headquarters:** Cairo, Egypt (New Cairo & Maadi Branches)

---

## Executive Summary

**UniGerman** (`https://unigerman.education/`) is a comprehensive, dual-language (English / Arabic) educational consultancy, institutional partnership management platform, and e-commerce service portal based in Cairo, Egypt. It serves as an official institutional bridge between Egyptian students/schools/universities and the German educational system, while also operating secondary commercial divisions.

Unlike conventional brochure or lead-generation websites, UniGerman operates a **full e-commerce service model**:
- **100 standardized educational, visa, document, relocation, and language services** available for direct online purchase.
- Pricing in Egyptian Pounds (**EGP 450.00** to **EGP 45,500.00**).
- Dynamic client-side shopping cart with interactive quantity stepper on product pages.
- 2-Step secure checkout flow (`/create-order`).
- Student authentication and account management (`/login`, `/register`, `/profile`).
- Institutional partnership portal operating as the **official partner of MCI in Egypt**, managing an 8-step blueprint for founding German Faculties at universities.

---

## Documentation Index

The report is organized into modular documents within `unigerman-Platform/Docs/`:

| Document | Description |
| :--- | :--- |
| **[01-website-overview-and-architecture.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/01-website-overview-and-architecture.md)** | Core business pillars, full site hierarchy tree (Sitemap), global layout, navigation, and localization architecture (EN & AR RTL). |
| **[02-page-breakdown-and-content.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/02-page-breakdown-and-content.md)** | Detailed audit of every page, exact headings, copy, testimonials, forms, CTAs, interactive tabs, and legal clauses. |
| **[03-course-and-service-catalog.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/03-course-and-service-catalog.md)** | Exhaustive catalog breakdown across all 11 categories (100 items), pricing ranges, PocketBase asset storage, and service scopes. |
| **[04-technical-and-ux-analysis.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/04-technical-and-ux-analysis.md)** | Technical stack (SvelteKit, UnoCSS, PocketBase, RPC APIs), UX behavior, scroll-reveal mechanics, SSR hydration edge cases, and translation quirks. |

---

## Complete Site Architecture & Route Tree

```text
https://unigerman.education/
│
├── [Global Header]
│   ├── Logo (/logo.jpg) ─────────► / (Home)
│   ├── Inline Desktop Nav / Mobile Drawer:
│   │   ├── / ────────────────────► Home (Landing Page)
│   │   ├── /about ───────────────► About Us (Mission & 4 Operating Sectors)
│   │   ├── /services ────────────► Our Services
│   │   │   ├── #study ───────────► 01 Student Services (Study in Germany)
│   │   │   ├── #partnerships ────► 02 University Partnerships
│   │   │   ├── #cars ────────────► 03 Car Trading & Rental Services
│   │   │   ├── #agriculture ─────► 04 Agricultural Investment Services (Revealed on scroll)
│   │   │   └── #events ──────────► 05 Exhibition & Event Management
│   │   ├── /partnerships ────────► Partnerships Program (MCI Egypt; Tabs: Schools | Universities)
│   │   ├── /products ────────────► Courses & Services Catalog (100 products, 11 category pills)
│   │   │   └── /products/<slug> ─► Dynamic Product Detail Pages (PocketBase images, Enroll Now, Stepper)
│   │   └── /contact ─────────────► Contact Us (2 Cairo Branches, Phone, Emails, Inquiry Form)
│   └── Header Utilities:
│       ├── [AR / EN] ────────────► In-place Language & RTL/LTR Toggle (No URL change)
│       ├── Cart Button ──────────► /create-order (Displays live item count badge)
│       └── Login Button ─────────► /login (Gradient Pill CTA)
│
├── [Account & E-Commerce Flow]
│   ├── /create-order ────────────► Secure Checkout (Step 1: Student Info, Step 2: Billing Address, Summary, Pay)
│   ├── /login ───────────────────► Student Login Form
│   ├── /register ────────────────► Student Account Registration (Terms agreement checkbox)
│   └── /profile ─────────────────► Student Dashboard (Guarded: "Access Restricted" if unauthenticated)
│
└── [Global Footer]
    ├── Brand Mission Statement
    ├── Platform Links:
    │   ├── /products ────────────► Products Catalog
    │   ├── /login ───────────────► Student Login
    │   └── /create-order ────────► Create Order (AR: إنشاء النظام)
    └── Legal & Compliance:
        ├── /refund-policy ───────► Refund Policy (14-day window under Egyptian Consumer Law)
        ├── /privacy-policy ──────► Privacy Policy (Personal/academic data, German bank & embassy sharing)
        └── /terms-and-conditions ► Terms of Service (Service scope, liability disclaimers, Egyptian law)
```
