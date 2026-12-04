# UniGerman Platform — Spec-Kit Specify Prompts Suite

> **Suite Version:** 1.0  
> **Generation Date:** 2026-11-25  
> **Author:** Antigravity Systems Architect  
> **Inputs:** `Docs/analysis/*` (`BRD.md v1.0`, `SRS.md v2.0`, `SDD.md v2.0`, `requirements.json v2.0`, `Traceability-Matrix.md v1.0`, `openapi.yaml v2.0`, `adr/ADR-001`–`ADR-004`, `.specify/memory/constitution.md v1.6.0`)  
> **Target Framework:** GitHub Spec-Kit (`/speckit-specify`)

---

## 1. Executive Overview

This directory contains the complete, authoritative collection of **Spec-Kit Specify Prompts** for the **UniGerman Platform** (`https://unigerman.education/`). Every prompt is crafted to be passed directly into `/speckit-specify <prompt>` or executed sequentially by autonomous coding agents.

The 10 feature prompts cite every business requirement (`BR-001` through `BR-010`), functional requirement (`FR-001` through `FR-018`), architectural component (`CMP-001` through `CMP-008`), business rule (`BRL-001` through `BRL-004`), security threat mitigation (`TM-001` through `TM-006`), non-functional requirement (`NFR-001` through `NFR-007`), technical risk (`TRK-001` through `TRK-003`), project risk (`RSK-001` through `RSK-005`), and KPI (`KPI-001` through `KPI-005`).

`NFR-005` is owned as the CI toolchain in Specify-01 and restated as the required proof on each later feature. `NFR-006` is cited on Specify-01 as an open conflict: SRS and ADR-004 require Sentry with PII scrubbing, while Constitution Principle V forbids a hosted Sentry dependency. `RSK-004` is an operational quarterly EGP price review on Specify-02, not a new currency-conversion feature.

Execution order is Specify-01 through Specify-10. Do not reorder: persistence, catalog API, SPA, cart, student auth, staff admin, checkout, Paymob, partnerships, then contact/legal/SEO.

| Analysis file | Carried by |
| :--- | :--- |
| `Pipeline-Log.md`, `ADR-001`, `ADR-004`, `SRS.md` §2.3–2.4 and §5, `SDD.md` §3 and §8 | Specify-01 |
| `BRD.md` `BR-001` and §8.2, `openapi.yaml` catalog paths, `ASM-003` | Specify-02 |
| `BRD.md` §6 and `BR-009`, `ADR-002`, `RSK-003`, `RSK-005`, `NFR-001`, `NFR-002` | Specify-03 |
| `BR-002`, `FR-005`, `BRL-002` | Specify-04 |
| `BR-005` student half, `FR-011`–`FR-013`, `FR-015`, `TM-004`, `TM-006` | Specify-05 |
| `FR-014`, `TM-005`, SuperAdmin price edits | Specify-06 |
| `BR-003`, `FR-006`, `FR-007`, `BRL-001`, `BRL-003`, `TM-001` | Specify-07 |
| `ADR-003`, `BR-004`, `FR-008`–`FR-010`, `ASM-002`, `RSK-002` | Specify-08 |
| `BR-006`, `BR-008`, `FR-016`, `FR-017`, `ASM-004` | Specify-09 |
| `BR-007`, `BR-010`, `FR-018`, `CON-001`, `CON-002`, `RSK-001`, `BRL-004` | Specify-10 |
| `Traceability-Matrix.md`, `requirements.json`, `Executive-Summary.md`, `Technical-Summary.md` | Index only. Every ID they list is assigned in the rows above. SWOT, competitive table, and TEOS stay business context inside the prompt that owns the related risk, not separate features. |

---

## 2. Definitive Execution Order & Dependency Graph

The prompts are ordered according to strict architectural dependencies: foundational persistence and runtime topology first, followed by data APIs, frontend UI foundations, state management, security boundaries, transaction engines, and finally peripheral lead generation and SEO.

```mermaid
flowchart TD
    P01["Specify-01: Core Infrastructure & PostgreSQL Persistence"]
    P02["Specify-02: Course Catalog & Categories Engine"]
    P03["Specify-03: React 19 SPA & Arabic RTL Localization"]
    P04["Specify-04: Dynamic Shopping Cart State"]
    P05["Specify-05: Student Auth & Document Vault"]
    P06["Specify-06: Hardened Staff Admin & 2FA"]
    P07["Specify-07: Two-Step Checkout & Order Recalculation"]
    P08["Specify-08: Paymob Gateway & Celery Worker"]
    P09["Specify-09: Institutional Partnerships & Corporate Sectors"]
    P10["Specify-10: Multi-Branch Contact, Legal & SEO"]

    P01 --> P02
    P01 --> P05
    P01 --> P06
    P02 --> P03
    P03 --> P04
    P04 --> P07
    P05 --> P07
    P07 --> P08
    P03 --> P09
    P01 --> P10
    P03 --> P10
    P08 --> P10
```

---

## 3. Specification Prompts Registry

| Execution Order | File Name | Feature Short Name | Target Directory | Primary Component(s) | Primary Requirement(s) |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **01** | [`Specify-01-core-infrastructure-and-database.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-01-core-infrastructure-and-database.md) | `core-infrastructure` | `specs/001-core-infrastructure` | `CMP-004`, `CMP-008` | `NFR-003`, `NFR-004`, `NFR-005`, `NFR-006`, `NFR-007`, `TRK-001`, `ADR-001`, `ADR-004` |
| **02** | [`Specify-02-course-catalog-and-categories.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-02-course-catalog-and-categories.md) | `catalog-engine` | `specs/002-catalog-engine` | `CMP-002`, `CMP-004` | `BR-001`, `FR-001`, `BRL-003`, `NFR-001`, `NFR-005`, `RSK-004` |
| **03** | [`Specify-03-react-spa-foundation-and-localization.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-03-react-spa-foundation-and-localization.md) | `spa-foundation-i18n` | `specs/003-spa-foundation-i18n` | `CMP-001`, `CMP-008` | `BR-001`, `BR-009`, `FR-002`, `FR-003`, `FR-004`, `NFR-001`, `NFR-002` |
| **04** | [`Specify-04-dynamic-shopping-cart.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-04-dynamic-shopping-cart.md) | `dynamic-cart` | `specs/004-dynamic-cart` | `CMP-001` | `BR-002`, `FR-005`, `BRL-002`, `KPI-002` |
| **05** | [`Specify-05-student-authentication-and-document-vault.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-05-student-authentication-and-document-vault.md) | `auth-document-vault` | `specs/005-auth-document-vault` | `CMP-004`, `CMP-005`, `CMP-007` | `BR-005`, `BR-007`, `FR-011`, `FR-012`, `FR-013`, `FR-015`, `TM-004`, `TM-006` |
| **06** | [`Specify-06-hardened-staff-administration.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-06-hardened-staff-administration.md) | `staff-admin-2fa` | `specs/006-staff-admin-2fa` | `CMP-005`, `CMP-008` | `BR-005`, `FR-014`, `TM-005`, Constitution Principle III |
| **07** | [`Specify-07-two-step-checkout-and-order-engine.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-07-two-step-checkout-and-order-engine.md) | `checkout-order-engine` | `specs/007-checkout-order-engine` | `CMP-001`, `CMP-003`, `CMP-004` | `BR-003`, `BR-007`, `FR-006`, `FR-007`, `BRL-001`, `TM-001`, `KPI-001` |
| **08** | [`Specify-08-paymob-payment-gateway-and-celery-worker.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-08-paymob-payment-gateway-and-celery-worker.md) | `paymob-celery-worker` | `specs/008-paymob-celery-worker` | `CMP-003`, `CMP-007` | `BR-004`, `FR-008`, `FR-009`, `FR-010`, `ADR-003`, `TM-002`, `TM-003`, `TRK-002` |
| **09** | [`Specify-09-institutional-partnerships-and-corporate-sectors.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-09-institutional-partnerships-and-corporate-sectors.md) | `partnerships-corporate` | `specs/009-partnerships-corporate` | `CMP-001`, `CMP-006` | `BR-006`, `BR-008`, `FR-016`, `FR-017`, `KPI-004` |
| **10** | [`Specify-10-contact-inquiries-legal-and-seo.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/Specify-prompts/Specify-10-contact-inquiries-legal-and-seo.md) | `contact-legal-seo` | `specs/010-contact-legal-seo` | `CMP-001`, `CMP-006`, `CMP-007`, `CMP-008` | `BR-007`, `BR-009`, `BR-010`, `FR-018`, `BRL-001`, `BRL-004`, `KPI-003` |

---

## 4. How to Execute These Prompts

Run one prompt per `/speckit-specify` call, in order from Specify-01 through Specify-10. The whole markdown file is the feature description. Each file names `SPECIFY_FEATURE_DIRECTORY` and `GIT_BRANCH_NAME`, and it lists the only `[NEEDS CLARIFICATION]` markers that call may emit.

1. Open an agent session at the project root.
2. Invoke `/speckit-specify` and pass the full contents of the next file, starting with `Docs/Specify-prompts/Specify-01-core-infrastructure-and-database.md`.
3. Confirm `specs/00N-…/spec.md` matches the header directory in that file.
4. Specify-01 has one open clarification (Sentry versus PostgreSQL error logs). Specify-05 has two (login lockout window, reset-link lifetime). Answer those, then continue. The other eight prompts list no clarifications.
5. Continue with `/speckit-plan` and `/speckit-tasks` for that feature before starting the next prompt.

---

## Converge 1 Execution Order & Dependency Roadmap (Post-Specify-10)

Following the 6-perspective Converge 1 audit (`2026-12-04`), execute the remaining remediation and new feature prompts in this exact order:

| Order | Prompt File | Type | Why This Order |
| :---: |---|---|---|
| **1st** | [Audit/audit_report_remediation_converge_1.md](../Audit/audit_report_remediation_converge_1.md) | **Remediation Only** | Fixes P0 Document Vault gating/quotas, P1 form validation/accessibility, routing (`/catalog` → `/courses`), RTL/mobile overlaps, API/OpenAPI parity, and dead code. Must land first so new dashboards are built on a clean, accessible, spec-aligned foundation. |
| **2nd** | [Specify-11-guest-boundary-and-role-dashboards.md](./Specify-11-guest-boundary-and-role-dashboards.md) | **New Feature** | Enforces the **Strict Guest Browse-Only** policy (redirecting all non-catalog/non-auth routes to `/:lang/login`) and implements the 3 authenticated role dashboards (Student, Staff Advisor + University CRM, Superuser Governance). |
| **3rd** | [Specify-12-paymob-refunds-notifications-and-totp-recovery.md](./Specify-12-paymob-refunds-notifications-and-totp-recovery.md) | **New Feature** | Connects `OrderRefundService` to Paymob's refund API, adds automated bilingual refund/cancellation emails via Celery, and adds 8 single-use TOTP backup recovery codes for Staff/Superusers. |
