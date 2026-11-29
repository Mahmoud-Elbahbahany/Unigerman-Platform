# UniGerman Platform — Frontend Parity Specify Prompts

> **Suite Version:** 1.2  
> **Generation Date:** 2026-11-29  
> **Target Framework:** GitHub Spec-Kit (`/speckit-specify`)  
> **Target Feature Directory:** `specs/011-frontend-parity`  
> **Target Branch:** `011-frontend-parity`  

---

## 1. Overview

This directory contains the authoritative specification prompt to transform the `unigerman-Platform/frontend` client application so that its visual design, interactive motion, assets, page structure, and user experience become **100% identical** to the approved high-fidelity demo located at `UniGerman(FrontEnd)(Demo)/UniGerman`.

The prompt enforces **strict tech-stack invariance**:
- **Zero changes or additions to `package.json` dependencies.**
- Strictly retains React 19, TypeScript strict mode, Vite 6, Tailwind CSS 3.4, TanStack Query, `react-i18next`, `react-hook-form`, and Zod.
- All 3D card tilt physics, interactive globe, and flippable flashcards are implemented via **native Tailwind CSS, CSS 3D transforms (`perspective`, `rotateX`, `rotateY`), and native React mouse hooks**, eliminating any need for `framer-motion` or third-party animation libraries.

---

## 2. Specification Registry

| File Name | Short Name | Target Directory | Target Branch | Primary Scope |
| :--- | :--- | :--- | :--- | :--- |
| [`Specify-frontend-parity-all-in-one.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_12/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Frontend-Modifications/Specify-frontend-parity-all-in-one.md) | `frontend-parity` | `specs/011-frontend-parity` | `011-frontend-parity` | Full visual, structural, motion, asset, and page parity across all 44+ components with **strict zero tech-stack changes** |

---

## 3. How to Execute

### Step 1: Run Specify Command
From the root of `unigerman-Platform`, run:

```bash
/speckit-specify Docs/Specify-prompts/Frontend-Modifications/Specify-frontend-parity-all-in-one.md
```

This generates `specs/011-frontend-parity/spec.md` with all user stories, functional requirements, and acceptance criteria.

### Step 2: Plan and Task Generation
Following specification generation:

```bash
/speckit-plan
/speckit-tasks
```

### Step 3: Implementation
Execute the implementation tasks sequentially:

```bash
/speckit-implement
```

---

## 4. Key Architectural Guarantees Embedded

1. **Strict Zero Tech-Stack Changes:** No dependencies added or removed. Retains React 19, TypeScript, Vite, Tailwind, TanStack Query, and `react-i18next`. NO `framer-motion` (implemented natively with CSS 3D transforms and React hooks).
2. **Complete 44+ Component Mapping:** Covers all components, layout utilities (`ScrollToTop`, `PageContainer`), sections, and pages in a comprehensive mapping inventory.
3. **Route-Based Locale Prefixing:** URLs remain `/:lang/...` (e.g. `/en`, `/ar`, `/en/about`, `/en/courses`), with `/` redirecting to `/en`.
4. **Homepage & Catalog Separation:** `/:lang` mounts the complete 10-section `HomePage`, while the catalog moves to `/:lang/courses` (aliased to `/:lang/products`).
5. **Hybrid Auth Presentation:** Header quick-modals (`LoginModal`, `RegisterModal`) remain for immediate in-page access, accompanied by dedicated standalone pages (`/:lang/login`, `/:lang/register`, `/:lang/forgot-password`).
6. **Enriched Catalog Data:** Live Django API (`/api/v1/catalog/products/`) supplies course data, augmented with fallback metadata for syllabus steps, prerequisites, FAQs, and imagery.
7. **Brand Photography Assets:** All 12 curated images and official `logo.jpg` are copied into `public/images/` and `src/assets/images/`.
