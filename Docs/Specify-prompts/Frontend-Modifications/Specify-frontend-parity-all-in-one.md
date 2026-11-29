# Feature Specification Prompt: UniGerman Frontend Parity & High-Fidelity UI/UX Transformation

> **Prompt File:** `Docs/Specify-prompts/Frontend-Modifications/Specify-frontend-parity-all-in-one.md`  
> **Execution Order:** Step 11 (Frontend Parity Enhancement Master)  
> **Suggested Branch Name:** `011-frontend-parity`  
> **Target Feature Directory:** `specs/011-frontend-parity`  
> **Prerequisites:** All core features (`specs/001-core-infrastructure` through `specs/010-contact-legal-seo`)  
> **Primary Components:** `CMP-001` (React 19 Client SPA), `CMP-008` (Nginx Static SPA Host), `CMP-002` (Course Catalog), `CMP-004` (Cart & Checkout Engine), `CMP-005` (Student Auth & Profile), `CMP-006` (Partnerships & Inquiries), `CMP-007` (Document Vault)  
> **Primary Requirements & References:** `BR-001` through `BR-010`, `FR-001` through `FR-018`, `CMP-001` through `CMP-008`, `NFR-001`, `NFR-002`, `NFR-005`, Constitution Principles I, II, IV, VI  

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation:
```bash
/speckit-specify Docs/Specify-prompts/Frontend-Modifications/Specify-frontend-parity-all-in-one.md
```

- `SPECIFY_FEATURE_DIRECTORY` is `specs/011-frontend-parity`. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is `011-frontend-parity`.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- **Strict Tech-Stack Invariance:** Absolutely **ZERO changes or additions to the tech stack or dependencies**. The project MUST strictly retain its existing dependencies from `unigerman-Platform/frontend/package.json` and Constitution Principle II. Do NOT install `framer-motion` or third-party animation libraries. All animations, 3D card tilt physics, interactive globe, and flippable flashcards MUST be built using the existing stack (Tailwind CSS, native CSS 3D transforms, React mouse event hooks, and CSS keyframes).
- Maintain strict compatibility with the production Django REST API, PostgreSQL database, Paymob integration, and `react-i18next` localized route structure (`/:lang/...`).
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and proceed.

### Open clarifications

- None. All architectural parameters, including strict tech-stack preservation (no new packages), route prefixing (`/:lang`), hybrid modal/page authentication, API enrichment with fallback metadata, and asset migration, are locked.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Executive Purpose & Strategic Mandate
`unigerman-Platform/frontend` has fully functional backend connectivity (Django REST Framework, PostgreSQL persistence, Paymob payment webhooks, Celery workers, and Zod form schemas). However, its user interface is currently a minimal functional wireframe:
1. It lacks a true **`HomePage`** (`/` currently redirects to `/en` which mounts `CatalogPage` directly).
2. It lacks an **`About Us`** page.
3. `ServicesPage.tsx` is an unstyled 38-line skeleton.
4. `PartnershipsPage.tsx` is an unstyled 63-line skeleton.
5. It uses generic sky-blue Tailwind tokens (`#0284c7`) rather than the official brand identity.
6. It contains **zero photographic or branding assets** (`public/images/` and `src/assets/` are missing), displaying gray placeholder boxes.

The standalone demo located at `UniGerman(FrontEnd)(Demo)/UniGerman` represents the approved, high-fidelity UI/UX prototype:
- Authentic brand design system: Deep Midnight Purple (`#24133F`), Imperial Deep (`#180D2D`), Crimson Accent (`#E84A5B`), Amber Warmth (`#F28A32`), Soft Coral (`#FFF0E9`), Soft Lavender (`#F3EFF8`).
- 10-section engaging Homepage with interactive CEFR selector, 3D flippable German vocabulary flashcards, TrustStrip, Cinematic Scroll Roadmap, and CEFR Placement Quiz Modal.
- Complete editorial `AboutPage` and rich multi-sector `ServicesPage` (`#study`, `#business`, `#agriculture`, `#cars`, `#events`).
- 461-line institutional `PartnershipsPage` with 5 School Pillars and 8-Step University Roadmap.
- Rich 3D card tilt physics, interactive globe, and fluid scroll reveals.
- Complete photography assets (12 curated high-resolution photos + official UniGerman crest logo).

**Goal:** Transform `unigerman-Platform/frontend` so its visual presentation, interactivity, animations, and pages become **100% identical** to `UniGerman(FrontEnd)(Demo)/UniGerman`, while preserving production TypeScript strictness, real Django REST API integration, Paymob checkout, route-based URL localization (`/:lang/...`), and **without adding or modifying any dependencies in `package.json`**.

---

### 2. Strict Tech-Stack Invariance & Constitution Governance

#### Zero Added Dependencies (NO framer-motion):

No external animation or motion libraries may be added to package.json.
All interactive 3D perspective tilts (Card3D.tsx), interactive globe visualization (InteractiveGlobe.tsx), flippable German vocabulary flashcards, and modal dialog transitions are specified to use native Tailwind CSS, CSS 3D transforms (perspective: 1000px, transform-style: preserve-3d, rotateX, rotateY, backface-visibility: hidden), native React mouse event hooks (onMouseMove/onMouseLeave + requestAnimationFrame), and IntersectionObserver.

The implementation MUST NOT modify the dependencies of `unigerman-Platform/frontend`. It strictly complies with Constitution Principle II:

| Layer | Locked Platform Stack (Zero Modifications Permitted) |
| :--- | :--- |
| **Framework & Core** | React 19 (`^19.0.0`), `react-dom` 19 (`^19.0.0`) |
| **Language & Typings** | TypeScript (`^5.7.2`, strict mode), `@types/react`, `@types/react-dom` |
| **Build Tooling & Bundler** | Vite 6 (`^6.0.0`), `@vitejs/plugin-react` |
| **Styling & Design Tokens** | Tailwind CSS 3.4 (`^3.4.17`), `@tailwindcss/forms`, PostCSS, Autoprefixer |
| **State & Data Fetching** | `@tanstack/react-query` (`^5.62.0`) |
| **Routing** | `react-router-dom` (`^6.28.0`) |
| **Internationalization** | `i18next` (`^24.2.0`), `react-i18next` (`^15.2.0`), `@fontsource/inter`, `@fontsource/cairo`, `@fontsource/almarai` |
| **Form Management & Schema** | `react-hook-form` (`^7.92.0`), `@hookform/resolvers` (`^7.0.9`), `zod` (`^4.6.7`) |
| **Icons & Utilities** | `lucide-react` (`^0.468.0`), `clsx` (`^2.1.1`), `tailwind-merge` (`^2.6.0`) |
| **Testing Suite** | `vitest` (`^2.1.8`), `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` |
| **Animation & 3D Tilt** | **Zero external animation libraries (NO `framer-motion`).** Built entirely with native Tailwind CSS, CSS 3D transforms (`perspective`, `rotateX`, `rotateY`), React mouse hooks (`onMouseMove`/`onMouseLeave` + `requestAnimationFrame`), and `IntersectionObserver`. |

---

### 3. Component & File Parity Inventory

Every component, section, and page from `UniGerman(FrontEnd)(Demo)/UniGerman` is mapped to its production TypeScript equivalent in `unigerman-Platform/frontend`:

| Prototype Path (`Demo`) | Target Platform Path (`unigerman-Platform`) | Parity & Implementation Scope |
| :--- | :--- | :--- |
| `src/assets/logo.jpg` & `images/*` | `public/images/*` & `src/assets/images/*` | All 12 curated photography images + official crest logo copied directly. |
| `src/styles/tokens.css` | `src/styles/tokens.css` | Brand palette CSS variables, gradients, and radius tokens. |
| `src/styles/animations.css` | `src/styles/animations.css` | Native keyframe animations (`fade-up`, `glow`, `pulse-glow`, `flip-card`). |
| `src/components/common/Badge.jsx` | `src/components/common/Badge.tsx` | Typed badge pill with `primary`, `accent`, `purple`, `success`, `outline` variants. |
| `src/components/common/Breadcrumbs.jsx` | `src/components/common/Breadcrumbs.tsx` | Schema-ready breadcrumb trail with accessible ARIA navigation. |
| `src/components/common/Button.jsx` | `src/components/common/Button.tsx` | Upgraded button with brand variants, sizes, icon slots, and loading spinner. |
| `src/components/common/Card3D.jsx` | `src/components/common/Card3D.tsx` | Native CSS 3D tilt perspective container driven by cursor coordinates. |
| `src/components/common/CartDrawer.jsx` | `src/components/cart/CartDrawer.tsx` | Slide-over drawer with itemized list, quantity steppers, subtotal, and checkout CTA. |
| `src/components/common/CourseCard.jsx` | `src/components/catalog/CourseCard.tsx` | Enhanced card with badges, level pill, duration, price, stepper, and Add to Cart. |
| `src/components/common/EmptyState.jsx` | `src/components/common/EmptyState.tsx` | Reusable empty state view with illustration, title, description, and CTA. |
| `src/components/common/FAQAccordion.jsx` | `src/components/common/FAQAccordion.tsx` | Accessible expandable accordion with smooth transition and chevron rotation. |
| `src/components/common/FormField.jsx` | `src/components/common/FormField.tsx` | Typed accessible input wrapper with label, validation errors, and hint text. |
| `src/components/common/InteractiveGlobe.jsx` | `src/components/common/InteractiveGlobe.tsx` | Native SVG European academic bridge visualization linking Cairo to Germany. |
| `src/components/common/LevelAssessmentModal.jsx` | `src/components/common/LevelAssessmentModal.tsx` | Interactive CEFR diagnostic quiz modal with scoring logic and course recommendation. |
| `src/components/common/SectionHeading.jsx` | `src/components/common/SectionHeading.tsx` | Reusable section header with eyebrow badge, title, subtitle, and alignment props. |
| `src/components/common/ServiceCard.jsx` | `src/components/common/ServiceCard.tsx` | Multi-sector service card with icon, title, deliverables list, and anchor button. |
| `src/components/common/TestimonialCard.jsx` | `src/components/common/TestimonialCard.tsx` | Testimonial card with student photo, university crest, star ratings, and quote. |
| `src/components/layout/Header.jsx` | `src/components/layout/Header.tsx` | Scroll-aware dynamic header (transparent -> frosted glass white), logo crest, drawer. |
| `src/components/layout/MobileMenu.jsx` | `src/components/layout/MobileMenu.tsx` | Animated mobile drawer with full navigation, language switcher, and auth buttons. |
| `src/components/layout/Footer.jsx` | `src/components/layout/Footer.tsx` | 4-column footer with branch addresses, phone, legal disclaimer (Law 181/2018). |
| `src/components/layout/PageContainer.jsx` | `src/components/layout/PageContainer.tsx` | Layout container enforcing responsive gutters and max-width boundaries. |
| `src/components/layout/ScrollToTop.jsx` | `src/components/layout/ScrollToTop.tsx` | Route listener resetting window scroll position to (0, 0) upon navigation. |
| `src/components/sections/HeroSection.jsx` | `src/components/sections/HeroSection.tsx` | Hero banner with CEFR selector, flippable 3D vocab card, dual CTAs, live counters. |
| `src/components/sections/TrustStrip.jsx` | `src/components/sections/TrustStrip.tsx` | 4 accreditation pillars with high-contrast Lucide icons. |
| `src/components/sections/CinematicScrollJourney.jsx` | `src/components/sections/CinematicScrollJourney.tsx` | 4-milestone roadmap with HUD statistics, highlights, and photographic backgrounds. |
| `src/components/sections/AboutPreview.jsx` | `src/components/sections/AboutPreview.tsx` | 4 key metrics (5+, 1000+, 10+, 4+) and corporate overview preview. |
| `src/components/sections/ServicesPreview.jsx` | `src/components/sections/ServicesPreview.tsx` | Categorized service cards grid linking directly to service sections. |
| `src/components/sections/FeaturedCourses.jsx` | `src/components/sections/FeaturedCourses.tsx` | Top educational courses grid with EGP pricing and quick enrollment triggers. |
| `src/components/sections/HowItWorks.jsx` | `src/components/sections/HowItWorks.tsx` | 4-step clear student journey from diagnostic counseling to German matriculation. |
| `src/components/sections/Testimonials.jsx` | `src/components/sections/Testimonials.tsx` | Verified student reviews grid with university destinations (TU Munich, RWTH Aachen). |
| `src/components/sections/FAQSection.jsx` | `src/components/sections/FAQSection.tsx` | Top 6 questions categorized with pill filters and expandable accordions. |
| `src/components/sections/CTASection.jsx` | `src/components/sections/CTASection.tsx` | High-contrast dual CTA closing banner with gradient glow backdrop. |
| `src/pages/HomePage.jsx` | `src/pages/HomePage.tsx` | New root landing page mounted at `/:lang` (integrating all 10 homepage sections). |
| `src/pages/AboutPage.jsx` | `src/pages/AboutPage.tsx` | Dedicated About Us page (`/:lang/about`) with corporate values and 4 business sectors. |
| `src/pages/ServicesPage.jsx` | `src/pages/ServicesPage.tsx` | Full 5-sector portal (`/:lang/services`) with anchor navigation (`#study`, `#business`, etc.). |
| `src/pages/PartnershipsPage.jsx` | `src/pages/PartnershipsPage.tsx` | 461-line institutional page (`/:lang/partnerships`) with School & University roadmaps. |
| `src/pages/CatalogPage.jsx` | `src/pages/CatalogPage.tsx` | Course catalog relocated to `/:lang/courses` with instant search and category pills. |
| `src/pages/ProductDetailsPage.jsx` | `src/pages/ProductDetailPage.tsx` | Course details page with hero backdrop photo, roadmap, prerequisites, and FAQs. |
| `src/pages/ContactPage.jsx` | `src/pages/contact/ContactPage.tsx` | High-fidelity contact page with New Cairo & Maadi cards, phone, email, and inquiry form. |
| `src/pages/CheckoutPage.jsx` | `src/pages/CheckoutPage.tsx` | 2-step checkout with itemized review, quantity steppers, Law 181/2018 affirmative consent. |
| `src/pages/ProfilePage.jsx` | `src/pages/ProfilePage.tsx` | Student portal dashboard with VPD milestone progress tracker and Document Vault. |
| `src/pages/LoginPage.jsx` | `src/pages/LoginPage.tsx` | Dedicated standalone login page at `/:lang/login` (coexisting with header modal). |
| `src/pages/RegisterPage.jsx` | `src/pages/RegisterPage.tsx` | Dedicated standalone register page at `/:lang/register` (coexisting with header modal). |
| `src/pages/ForgotPasswordPage.jsx` | `src/pages/ForgotPasswordPage.tsx` | Dedicated standalone password recovery page at `/:lang/forgot-password`. |
| `src/pages/LegalPage.jsx` | `src/pages/LegalPage.tsx` | Unified tabbed legal agreement covering Terms, Privacy, and Refund Policy. |

---

### 4. Comprehensive Scope & Implementation Specifications

#### Phase 1: Brand Design Tokens, Media Assets & Native Motion Scaffolding
1. **Asset Migration:**
   - Copy all 12 photography images and `logo.jpg` from `UniGerman(FrontEnd)(Demo)/UniGerman/public/images/` and `src/assets/images/` into `unigerman-Platform/frontend/public/images/` and `unigerman-Platform/frontend/src/assets/images/`.
   - Ensure paths `/images/logo.jpg`, `/images/hero-campus.jpg`, `/images/language-learning.jpg`, etc., resolve correctly in production builds.
2. **Design Tokens & Tailwind Configuration:**
   - Update `tailwind.config.ts` to extend the full Demo brand palette:
     ```ts
     brand: {
       primary: '#24133F',
       deep: '#180D2D',
       accent: '#E84A5B',
       'accent-warm': '#F28A32',
       'accent-soft': '#FFF0E9',
       'purple-soft': '#F3EFF8',
       text: '#292536',
       muted: '#777382',
       border: '#E9E5ED',
       surface: '#FFFFFF',
       page: '#FCFAFD',
       success: '#23845B',
       error: '#C83E4D',
     }
     ```
   - Port custom gradient backgrounds: `brand-gradient` and `hero-gradient`.
   - Port custom shadows: `card`, `card-hover`, `dropdown`, `elevated`.
   - Port border-radius tokens: `card` (20px), `button` (12px), `input` (12px).
   - Port `tokens.css`, `animations.css`, and integrate with `src/index.css`.
3. **Native CSS & React Motion Scaffolding (No external dependencies):**
   - Implement typed reusable motion components:
     - `src/components/common/Card3D.tsx`: Interactive 3D tilt card using React mouse events (`onMouseMove`, `onMouseLeave`), `requestAnimationFrame`, and CSS 3D transforms (`perspective: 1000px`, `rotateX`, `rotateY`, `transition: transform 0.15s ease-out`).
     - `src/components/common/InteractiveGlobe.tsx`: SVG academic pathway globe visualization with native SVG animations and CSS keyframes.
     - `src/components/common/LevelAssessmentModal.tsx`: Interactive CEFR placement diagnostic modal with native CSS fade/scale dialog transitions and scoring logic.

#### Phase 2: Navigation, Dynamic Header, Footer & Layout Utilities Parity
1. **Dynamic Floating Header (`src/components/layout/Header.tsx`):**
   - Implement scroll-aware visual behavior: transparent at top (`window.scrollY <= 20px`), transitioning smoothly to frosted glass white (`bg-white/95 backdrop-blur-md shadow-card border-b border-brand-border/80`) when scrolled (`window.scrollY > 20px`).
   - Brand mark: `/images/logo.jpg` crest, "UniGerman" title, and "Egypt • مصر" subtitle.
   - Navigation links: `Home` (`/:lang`), `About Us` (`/:lang/about`), `Courses & Catalog` (`/:lang/courses`), `Services` (`/:lang/services`), `Partnerships` (`/:lang/partnerships`), `Contact` (`/:lang/contact`).
   - Cart button: Floating pill showing live item count with sliding `CartDrawer` trigger.
   - Language Switcher: Preserves current sub-path when toggling between `/en` and `/ar`.
   - Auth triggers: Quick modals for instant login/register, plus direct link to `/profile` when authenticated.
   - Mobile navigation: Full-screen animated slide-over menu (`MobileMenu.tsx`).
2. **Comprehensive Footer (`src/components/layout/Footer.tsx`):**
   - 4-column rich layout: Brand narrative & credentials, Dual Cairo branch physical addresses (New Cairo & Maadi) with direct telephone links (`+20 10 9282 0287`), Course Categories, Legal Links (Privacy, Terms, Refund Policy).
   - Regulatory notice: Explicit Egyptian Consumer Protection Law 181/2018 notice and Cairo Court of First Instance jurisdiction statement.
3. **Layout Utilities (`ScrollToTop.tsx`, `PageContainer.tsx`):**
   - Implement `ScrollToTop.tsx` route observer resetting scroll coordinates to top on page navigation.
   - Standardize responsive container gutters across all views using `PageContainer.tsx`.

#### Phase 3: Complete Multi-Section Homepage (`HomePage.tsx`)
Create `src/pages/HomePage.tsx` mounted at `/:lang` (with `/` redirecting to `/:lang`):
1. **`HeroSection.tsx`:**
   - Headline: *"Learn German. Unlock Your Future."*
   - Interactive CEFR Quick Selector (A1, A2, B1, B2) dynamically highlighting hours and milestones.
   - Interactive 3D German Vocabulary Flashcard (*Die Zukunft*, *Das Studium*, *Die Chance*) with audio cues and CSS 3D flip interaction (`transform-style: preserve-3d; transform: rotateY(180deg)`).
   - Dual CTAs: "Explore Courses" (linking to `/:lang/courses`) and "Discover Your Level" (triggering `LevelAssessmentModal`).
   - Ambient background lighting and live cohort enrollment counter.
2. **`TrustStrip.tsx`:** 4 verified accreditation pillars with high-contrast Lucide icons.
3. **`CinematicScrollJourney.tsx`:** 4-chapter interactive student roadmap (Linguistic Awakening -> Academic Evaluation Uni-Assist/VPD -> Visa & Sperrkonto -> German Arrival & Double Degree) with HUD statistics, highlights, and photographic backgrounds.
4. **`AboutPreview.tsx`:** Key metrics grid (5+ years, 1000+ students, 10+ university partners, 4 business sectors) with corporate overview.
5. **`ServicesPreview.tsx`:** Categorized card grid linking directly to service sections.
6. **`FeaturedCourses.tsx`:** Dynamic grid of top educational courses with EGP pricing and quick-add actions.
7. **`HowItWorks.tsx`:** 4-step clear trajectory from consultation to enrollment.
8. **`Testimonials.tsx`:** Student success stories with photos, university destinations, and verified reviews.
9. **`FAQSection.tsx`:** Accordions addressing Studienkolleg, visa timing, blocked accounts, and CEFR requirements.
10. **`CTASection.tsx`:** High-conversion dual CTA closing banner.

#### Phase 4: Editorial Pages Parity (About, Services, Partnerships, Legal)
1. **`AboutPage.tsx` (`/:lang/about`):**
   - Hero banner with campus photographic backdrop.
   - Corporate values: Academic Precision, Transparency & Integrity, Pedagogical Excellence, Bilateral Academic Bridges.
   - 4 Commercial Sectors: Education & Study Abroad, Car Trading & Rental, Agricultural Investment, Exhibition & Event Management.
   - Official MCI partnership credentials and operational statistics.
2. **`ServicesPage.tsx` (`/:lang/services`):**
   - Complete redesign replacing the 38-line skeleton.
   - Hero banner with German seminar photography.
   - 5 dedicated sections with smooth hash jump targets:
     - Section 01: Student Services — Study in Germany (`#study`)
     - Section 02: Business & Institutional Services (`#business`)
     - Section 03: Agricultural Land & Investment (`#agriculture`)
     - Section 04: Car Trading, Rental & Fleet Management (`#cars`)
     - Section 05: Exhibitions & Academic Fairs (`#events`)
   - Uses `ServiceCard`, `Card3D`, and responsive imagery.
3. **`PartnershipsPage.tsx` (`/:lang/partnerships`):**
   - Complete redesign replacing the 63-line skeleton.
   - Hero banner with European campus photo.
   - Interactive Audience Tabs: "Schools" and "Universities".
   - School Track: 5 comprehensive institutional pillars.
   - University Track: 8-Step Double-Degree Roadmap with milestone badges and deliverables.
   - MCI Partner Spotlight section.
   - Live backend integration: Institutional Inquiry Form bound to `/api/v1/partnerships/inquiries/`.
4. **`LegalPage.tsx` (`/:lang/privacy-policy`, `/:lang/terms`, `/:lang/refund-policy`):**
   - High-fidelity tabbed layout covering Egyptian Law 181/2018, 14-day refund window, non-refundable consular exclusions, and dispute jurisdiction.

#### Phase 5: Catalog, Product Detail, Checkout & Dedicated Auth Pages
1. **`CatalogPage.tsx` (Moved to `/:lang/courses` and `/:lang/products`):**
   - Live search input with instant clear button (`X`) synchronized with URL query `?search=...`.
   - 11 category pills with item counts and active highlight pills.
   - `CourseCard.tsx` enhanced with Demo styling: badges, level indicators, duration, formatted EGP price, quantity stepper `[ - ] 1 [ + ]`, and direct Add to Cart.
2. **`ProductDetailPage.tsx` (`/:lang/courses/:slug` & `/:lang/products/:slug`):**
   - High-impact hero photo backdrop with dark gradient overlay.
   - Academic roadmap, prerequisites, what's included checklist.
   - Live Django catalog data enriched with fallback metadata for syllabus/prerequisites.
   - Interactive quantity stepper and direct checkout trigger.
   - Related courses carousel / grid.
   - Course-specific FAQ accordions.
3. **`CheckoutPage.tsx` (`/:lang/create-order` & `/:lang/checkout`):**
   - 2-step checkout flow (Step 1: Student details & Egyptian mobile `+20 1[0125]XXXXXXXX` validation, Step 2: Payment method selection with Paymob card, Meeza, mobile wallets, Fawry).
   - Affirmative consent checkbox for Egyptian Consumer Protection Law 181/2018 (unchecked by default).
   - Quantity stepper and inline item removal in order review summary.
4. **`ProfilePage.tsx` (`/:lang/profile`):**
   - Student portal dashboard with VPD milestone progress tracker (VPD Application, German Language Proficiency, Blocked Account/Sperrkonto, Student Visa, Accommodation).
   - Document Vault view with secure file upload.
5. **Dedicated Standalone Auth Pages:**
   - Create `LoginPage.tsx` at `/:lang/login`.
   - Create `RegisterPage.tsx` at `/:lang/register`.
   - Create `ForgotPasswordPage.tsx` at `/:lang/forgot-password`.
   - Ensure header modals (`LoginModal`, `RegisterModal`) remain functional for quick in-page login/register, sharing identical auth logic.

#### Phase 6: Internationalization & Localization (`react-i18next`)
1. **Translation Dictionary Migration:**
   - Migrate all English and Arabic copy from Demo `src/data/translations.js` into `src/locales/en/translation.json` and `src/locales/ar/translation.json`.
   - Ensure keys match across namespaces (`nav`, `hero`, `trust`, `services`, `partnerships`, `about`, `catalog`, `checkout`, `legal`, `contact`, `profile`).
2. **RTL Parity & Typography:**
   - Verify `dir="rtl"` layout flipping across all components.
   - Inter font for English, Cairo / Almarai font for Arabic.
   - Pass automated i18n parity audit: `npm run test:i18n`.

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Homepage Parity & First-Impression Immersion (Priority: P1)
As a prospective student or parent visiting `https://unigerman.education/`, I want to experience a high-end, interactive educational homepage with CEFR level indicators, vocabulary flashcards, and clear academic milestones, so that I immediately trust UniGerman as a premier gateway to German education.

**Independent Test:**
Navigate to `http://localhost:5173/` or `http://localhost:5173/en`. Verify that the page loads the full Homepage containing the Hero section, CEFR selector, flippable 3D vocabulary card, TrustStrip, Cinematic Scroll Roadmap, AboutPreview, ServicesPreview, FeaturedCourses, Testimonials, FAQ accordion, and CTASection.

**Acceptance Criteria:**
1. **Given** a user navigates to `/`, **When** the URL resolves, **Then** the application redirects to `/en` and mounts `HomePage.tsx`.
2. **Given** the user scrolls down past 20px, **When** scrolling, **Then** the header smoothly transitions from transparent to white frosted glass blur with `shadow-card`.
3. **Given** the user clicks any CEFR pill (A1, A2, B1, B2), **When** clicked, **Then** the track hours and milestone description update instantly.
4. **Given** the user clicks the vocabulary flashcard, **When** clicked, **Then** the card executes a smooth 3D flip animation displaying the phonetic pronunciation, German sentence, and English translation via native CSS 3D transforms.
5. **Given** the user clicks "Discover Your Level", **When** clicked, **Then** `LevelAssessmentModal` opens with diagnostic questions and instant score placement.

---

### User Story 2 — Editorial Pages Parity (About, Services, Partnerships) (Priority: P1)
As an institutional partner or student, I want to explore dedicated, highly polished pages for About Us, Services, and Partnerships, so that I can understand UniGerman's corporate structure, multi-sector operations, and academic double-degree roadmap.

**Independent Test:**
Navigate to `/en/about`, `/en/services`, and `/en/partnerships`. Verify that all three pages render full editorial content matching the Demo layout with zero gray placeholder boxes.

**Acceptance Criteria:**
1. **Given** a user navigates to `/en/about`, **When** loaded, **Then** the page displays the campus photographic hero banner, the 4 key metrics (5+, 1000+, 10+, 4+), corporate values, and the 4 commercial sectors.
2. **Given** a user navigates to `/en/services#agriculture` or `/en/services#cars`, **When** loaded, **Then** the page smoothly scrolls to the matching sector section and renders complete descriptions, icons, and CTA buttons.
3. **Given** a user navigates to `/en/partnerships`, **When** toggling between "Schools" and "Universities", **Then** the view alternates between the 5 School Pillars and the 8-Step University Roadmap with milestone tags.
4. **Given** the user submits the Institutional Inquiry Form on the Partnerships page, **When** submitted, **Then** the payload is posted to `/api/v1/partnerships/inquiries/` and shows a verified confirmation message.

---

### User Story 3 — Catalog & Product Details Parity (Priority: P1)
As a student looking for a specific Studienkolleg course or visa package, I want to search and filter 100 products with 3D card tilt effects, quantity steppers, and view detailed course syllabi with prerequisites and FAQs, so that I can make an informed enrollment decision.

**Independent Test:**
Navigate to `/en/courses`. Filter by category and search by text query. Click on a course to navigate to `/en/courses/:slug`. Verify that the page renders the hero photo backdrop, roadmap, stepper, related courses, and FAQs.

**Acceptance Criteria:**
1. **Given** a user enters text into the search bar on `/en/courses`, **When** typed, **Then** the product grid filters in real-time (< 20ms) and updates the URL query string `?search=...`.
2. **Given** a user hovers over a `CourseCard`, **When** hovering, **Then** the card applies smooth 3D tilt perspective physics via native CSS transforms.
3. **Given** a user navigates to `/en/courses/:slug`, **When** loaded, **Then** the page displays the hero backdrop photo, academic roadmap, prerequisites checklist, FAQs, and related courses.
4. **Given** the user clicks `[ + ]` or `[ - ]` on the quantity stepper, **When** clicked, **Then** the quantity updates and synchronizes with the dynamic cart drawer.

---

### User Story 4 — Seamless Arabic RTL Parity & Visual Integrity (Priority: P1)
As an Arabic-speaking student or parent, I want to experience the complete website in fluent, natural Arabic with right-to-left layout flipping, Cairo typography, and zero English text leakage.

**Independent Test:**
Click the language switch to toggle from `/en` to `/ar`. Verify that all sections (Hero, Flashcards, Cinematic Journey, About, Services, Partnerships, Catalog, Checkout, and Footer) mirror seamlessly right-to-left with Cairo typography.

**Acceptance Criteria:**
1. **Given** the user clicks "العربية", **When** toggled, **Then** the URL updates from `/en/...` to `/ar/...`, `document.documentElement.dir` becomes `rtl`, and fonts apply `Cairo` / `Almarai`.
2. **Given** any page in `/ar/...`, **When** inspected, **Then** zero English text leakage exists in headlines, navigation links, or buttons.
3. **Given** the automated i18n test suite, **When** `npm run test:i18n` is executed, **Then** all translation keys across English and Arabic are 100% matched with zero missing keys.

---

### User Story 5 — Two-Step Checkout, Law 181/2018 Consent & Student Portal Dashboard (Priority: P1)
As a student completing an educational enrollment, I want a frictionless 2-step checkout with quantity adjustment, Egyptian mobile validation, and clear payment rail selection, followed by a personalized student dashboard to track my VPD milestones and upload documents.

**Independent Test:**
Add a service to the cart, navigate to `/en/create-order`, enter student details, verify Law 181/2018 affirmative consent, and submit. Upon order confirmation, navigate to `/en/profile` and verify the milestone progress tracker and document vault.

**Acceptance Criteria:**
1. **Given** a user is on `/en/create-order`, **When** reviewing items, **Then** quantity steppers `[ - ] 1 [ + ]` and inline trash removal operate reactively with real-time total recalculation.
2. **Given** the user fills student information, **When** entering phone, **Then** Egyptian mobile formatting (`+20 1[0125]XXXXXXXX`) is strictly validated.
3. **Given** the Law 181/2018 refund consent checkbox, **When** page loads, **Then** the box is unchecked by default and must be affirmatively ticked to enable order submission.
4. **Given** an authenticated student navigates to `/en/profile`, **When** loaded, **Then** the VPD milestone tracker displays the 5 academic progress stages alongside the Document Vault upload interface.

---

### User Story 6 — Common Design System & Layout Utilities Parity (Priority: P1)
As a developer and user, I want all common UI components (buttons, badges, section headings, breadcrumbs, modals, drawer, and empty states) to use unified tokens, accessible ARIA attributes, and smooth scroll behavior, ensuring consistent UX across the entire platform.

**Independent Test:**
Inspect `Header`, `Footer`, `CartDrawer`, `Breadcrumbs`, `Badge`, `Button`, and page transitions. Verify that navigating between routes triggers `ScrollToTop`, breadcrumbs link back accurately, and modal dialogs trap focus accessibly.

**Acceptance Criteria:**
1. **Given** a user navigates between any two routes, **When** navigation completes, **Then** `ScrollToTop` automatically scrolls the viewport to `(0, 0)`.
2. **Given** any modal or drawer opens (`CartDrawer`, `LevelAssessmentModal`, `LoginModal`), **When** opened, **Then** the background scroll is locked and the dialog receives initial focus with `aria-modal="true"`.
3. **Given** buttons and badges across all pages, **When** inspected, **Then** they consume unified tokens from `tailwind.config.ts` without arbitrary hardcoded hex codes.

---

## Technical Constraints & Quality Gates

1. **Strict Tech-Stack Invariance (Zero Package Changes):**
   - `package.json` dependencies MUST NOT be modified. No new libraries (including `framer-motion`) may be added.
   - All interactive 3D perspective tilts, flippable flashcards, modals, and animations MUST be implemented using native Tailwind CSS transitions, CSS 3D transforms (`perspective`, `rotateX`, `rotateY`), and React state/mouse hooks.
2. **Strict TypeScript & React 19:**
   - All ported components must be strictly typed TypeScript (`.tsx` / `.ts`) with zero `any` types.
   - Clean compilation: `npm run build` (`tsc && vite build`) must succeed with 0 errors.
3. **Responsive Mobile-First Verification:**
   - Zero horizontal overflow at **375px**, **768px**, and **1280px** viewports.
   - Touch targets for all interactive elements (buttons, pills, inputs, toggles) must be >= 44 CSS px.
4. **Motion Performance & Accessibility:**
   - All animations and transforms must honor `prefers-reduced-motion` settings.
   - 3D card tilt must gracefully fall back to flat layout on mobile touch devices.
5. **Production Build & Nginx Compatibility:**
   - Static assets referenced via `/images/...` must resolve cleanly under Nginx SPA hosting.
   - Total gzipped vendor bundle must remain optimized.
