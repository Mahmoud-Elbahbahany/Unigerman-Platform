# 01 — Website Overview & Architecture

## 1. Executive Summary & Brand Identity

**UniGerman** (operating in Egypt as **UniGerman Egypt**, and in Arabic as **يوني جيرمان مصر**) is a bilingual (English / Arabic) educational consultancy, institutional partnership manager, and multi-sector commercial service platform headquartered in Cairo, Egypt.

### Core Business Pillars
1. **Student Study Abroad Services (Study in Germany):** End-to-end guidance for Egyptian students seeking undergraduate, postgraduate, or doctoral study at German higher education institutions. This encompasses German language training (A1–C1), Studienkolleg foundation year placement, UniAssist and direct admissions, APS certificate processing, blocked bank accounts (Sperrkonto), statutory health insurance (Krankenkasse), German Embassy Cairo visa filing, and German housing/relocation assistance.
2. **Institutional Academic Partnerships (MCI Official Partner):** Operating as the **official partner of MCI in Egypt**, UniGerman builds academic bridges connecting Egyptian secondary schools and universities with German counterparts. For universities, it manages an 8-step blueprint to establish a **German Faculty** or **German University Division** delivering recognized German dual-degree curricula. For high schools, it creates direct matriculation pathways to German universities.
3. **Commercial & Corporate Business Sectors:**
   - **Car Trading & Rental Services:** Buying and selling certified vehicles, short- and long-term rentals, and corporate executive transport.
   - **Agricultural Land Investment:** Land acquisition, agricultural reclamation, and farm project management.
   - **Exhibition & Event Management:** Full-lifecycle planning and management of professional exhibitions and educational fairs.

---

## 2. Complete Site Hierarchy & Sitemap Tree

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
│   │   │   ├── #agriculture ─────► 04 Agricultural Investment Services (Revealed via scroll)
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

---

## 3. Global Layout & Structural Mechanics

### 3.1 Header (`<header>` / `banner`)
- **Brand Logo:** `UniGerman` (`/logo.jpg`), linking to root `/`.
- **Primary Navigation Bar:**
  - Standard desktop width (>1024px): Inline horizontal links (`Home`, `About`, `Services`, `Partnerships`, `Products`, `Contact`).
  - Drawer Mode: Triggered by an orange circular hamburger icon, opening a smooth right-side drawer menu. This drawer is also standard on mobile viewports and used when switching to Arabic RTL.
- **Utility Actions:**
  - **Language Toggle (`AR` / `EN`):** Modifies `<html lang="ar">` and triggers RTL layout mirroring in UnoCSS. Does not modify the URL path (no `/ar/` prefix).
  - **Cart Icon (`/create-order`):** Includes a dynamic counter badge. In new user sessions, this badge is pre-populated with `1` (holding the *German Proficiency Assessment* product by default).
  - **Login Button (`/login`):** Prominent gradient pill button (`Login` / `دخول`).

### 3.2 Footer (`<footer>` / `contentinfo`)
- **Mission Statement:**
  > *"Empowering students in Egypt with premium language education. Master English and German with our advanced curriculum and expert instructors."*
- **Platform Column:** Quick links to `/products`, `/login`, and `/create-order`.
  > *Localization Note:* In Arabic mode, *"Create Order"* is translated as **`إنشاء النظام`** ("Create System") instead of `إنشاء طلب`.
- **Legal Column:** Links to `/refund-policy`, `/privacy-policy`, and `/terms-and-conditions`.
- **Copyright Notice:** `© 2026 UniGerman. All rights reserved.` (remains in English across both language modes).

---

## 4. Bi-Directional Localization (i18n) Architecture

The application implements a comprehensive client-side bilingual system:
- **Languages:** English (Default) and Arabic.
- **Font Stack:** **Google Fonts — Cairo** (`300`, `400`, `600`, `700`), an Egyptian-popular geometric Kufic/Naskh typeface.
- **Layout Direction:** Layout orientation switches seamlessly via UnoCSS utility classes.
- **Catalog Localization:** All 100 products, titles, prices, descriptions, and 11 category pills are fully localized into Arabic.
- **Mixed-Language Observation:** Certain UI strings remain in English even when Arabic is activated:
  - Homepage Success Story names (`Ahmed Hassan`, `Sarah Mohamed`) and titles (`Student`, `Doctor`, `Engineer`).
  - `/partnerships` University 8-step roadmap retains English prefixes (`Step 1:`, `Step 2:`, etc.).
  - `/create-order` retains `SSL Encrypted` and `Qty: 1`.
  - `/contact` retains English sub-labels (`Email`, `Phone`, `Address`) and English office address text.
