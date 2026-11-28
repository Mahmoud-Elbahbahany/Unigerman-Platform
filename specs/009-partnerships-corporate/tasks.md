---
description: "Task list for institutional partnerships and corporate sectors"
---

# Tasks: Institutional Partnerships and Corporate Sectors

**Input**: Design documents from `specs/009-partnerships-corporate/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included. The spec requires automated coverage of audience switching and the three service fragments, and the project uses test-first implementation. Write each story's tests so they fail before the implementation tasks in that phase.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

## Path Conventions

- Web client: `frontend/src/`, `frontend/tests/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Add the feature folders on the existing SPA without new dependencies.

- [x] T001 Create `frontend/src/features/partnerships/`, `frontend/src/features/services/`, `frontend/src/i18n/locales/en/`, and `frontend/src/i18n/locales/ar/` as described in `specs/009-partnerships-corporate/plan.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared bilingual loading both pages need.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T002 Register partnerships and services dictionaries for `en` and `ar` in the existing i18n setup under `frontend/src/i18n/`
- [x] T003 [P] Add empty `frontend/src/i18n/locales/en/partnerships.json` and `frontend/src/i18n/locales/ar/partnerships.json` so later story copy has a file to fill
- [x] T004 [P] Add empty `frontend/src/i18n/locales/en/services.json` and `frontend/src/i18n/locales/ar/services.json`

**Checkpoint**: Locale files load in both languages. User stories can start.

---

## Phase 3: User Story 1 - University dean reviews the German Faculty blueprint (Priority: P1) 🎯 MVP

**Goal**: `/en/partnerships` and `/ar/partnerships` open on Universities, show all eight blueprint steps, and let a visitor submit an institutional inquiry.

**Independent Test**: Open both language URLs, confirm Universities is active, expand a step with the keyboard, and submit an inquiry that is either accepted or shows retry per `specs/009-partnerships-corporate/contracts/partnership-inquiry.json`.

### Tests for User Story 1

- [x] T005 [P] [US1] Write a failing audience test in `frontend/tests/partnerships-audience.test.ts` that the first view is Universities and a switch does not change the partnerships path
- [x] T006 [P] [US1] Write a failing blueprint test in `frontend/tests/partnerships-blueprint.test.ts` for eight ordered steps with bilingual summary, milestone, deliverables, and planning window
- [x] T007 [P] [US1] Write a failing inquiry test in `frontend/tests/partnerships-inquiry.test.ts` for the payload and the accepted versus retry results in `specs/009-partnerships-corporate/contracts/partnership-inquiry.json`

### Implementation for User Story 1

- [x] T008 [P] [US1] Define the eight blueprint steps in `frontend/src/features/partnerships/blueprint.ts`, citing `data-model.md` `Blueprint step.order`, `Blueprint step.title`, `Blueprint step.summary`, `Blueprint step.milestone`, `Blueprint step.deliverables`, `Blueprint step.planningWindow`, and `Blueprint step.expanded`
- [x] T009 [P] [US1] Fill English and Arabic university copy in `frontend/src/i18n/locales/en/partnerships.json` and `frontend/src/i18n/locales/ar/partnerships.json` for the same `Blueprint step` fields
- [x] T010 [US1] Implement the in-memory audience switch in `frontend/src/features/partnerships/audiences.ts`, citing `data-model.md` `Partnership audience.id`, `Partnership audience.initial`, and `Partnership audience.address`
- [x] T011 [US1] Build the Universities presentation in `frontend/src/pages/PartnershipsPage.tsx` with expandable steps, visible focus, and at least 44px controls
- [x] T012 [P] [US1] Build `frontend/src/features/partnerships/InquiryForm.tsx` citing `data-model.md` `Institutional inquiry.institution`, `Institutional inquiry.role`, `Institutional inquiry.audience`, `Institutional inquiry.intent`, and `Institutional inquiry.locale`
- [x] T013 [US1] Submit through `frontend/src/features/partnerships/submitInquiry.ts` to `POST /api/v1/leads/` as specified in `specs/009-partnerships-corporate/contracts/partnership-inquiry.json`, keeping values on retry and not storing the inquiry locally
- [x] T014 [US1] Register `/:lang/partnerships` in `frontend/src/routes/index.tsx` per `specs/009-partnerships-corporate/contracts/public-routes.md`

**Checkpoint**: User Story 1 works in English and Arabic without the Schools or services pages.

---

## Phase 4: User Story 2 - School leader reviews a German pathway (Priority: P2)

**Goal**: The Schools audience shows language integration, teacher training, and a university pipeline, and labels the inquiry as schools.

**Independent Test**: On `/en/partnerships` and `/ar/partnerships`, select Schools and confirm the school offer is distinct from the eight-step blueprint and the inquiry audience is `schools`.

### Tests for User Story 2

- [x] T015 [P] [US2] Write a failing schools test in `frontend/tests/partnerships-schools.test.ts` for the three school topics and inquiry audience `schools` from `data-model.md` `Partnership audience.id`

### Implementation for User Story 2

- [x] T016 [P] [US2] Add Schools copy to `frontend/src/i18n/locales/en/partnerships.json` and `frontend/src/i18n/locales/ar/partnerships.json` for language integration, teacher training, and the university pipeline
- [x] T017 [US2] Show that Schools presentation from `frontend/src/pages/PartnershipsPage.tsx` while leaving the partnerships address unchanged, and set `Institutional inquiry.audience` to `schools` in `frontend/src/features/partnerships/InquiryForm.tsx`

**Checkpoint**: Schools and Universities both work. The address stays on partnerships.

---

## Phase 5: User Story 3 - Commercial visitor lands on a corporate sector (Priority: P2)

**Goal**: Direct and in-page visits to cars, agriculture, and events land on the matching heading. Unknown fragments stay at the top.

**Independent Test**: Fresh-load `/en/services#agriculture` and `/ar/services#cars`, then `#events`, and confirm each heading is in view. `/en/services#missing` stays at the top.

### Tests for User Story 3

- [x] T018 [P] [US3] Write a failing fragment test in `frontend/tests/services-fragments.test.ts` for `cars`, `agriculture`, `events`, and an unknown fragment resolving to the top

### Implementation for User Story 3

- [x] T019 [P] [US3] Define the three sectors in `frontend/src/features/services/sections.ts`, citing `data-model.md` `Corporate sector.id` and `Corporate sector.fragment` (`#cars`, `#agriculture`, `#events`)
- [x] T020 [P] [US3] Add bilingual headings and summaries in `frontend/src/i18n/locales/en/services.json` and `frontend/src/i18n/locales/ar/services.json`
- [x] T021 [US3] Build `frontend/src/pages/ServicesPage.tsx` so a known fragment scrolls after layout, an unknown fragment stays at the top, reduced motion jumps, and images do not overflow at 375px
- [x] T022 [US3] Register `/:lang/services` in `frontend/src/routes/index.tsx` per `specs/009-partnerships-corporate/contracts/public-routes.md` and keep these sections secondary in the existing primary navigation

**Checkpoint**: All three stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Shared accessibility and the release browser pass.

- [x] T023 [P] Confirm Arabic mirroring and 44px targets on `frontend/src/pages/PartnershipsPage.tsx` and `frontend/src/pages/ServicesPage.tsx`
- [x] T024 [P] Add a failing check in `frontend/tests/partnerships-audience.test.ts` that an audience switch finishes in under 20ms (`spec.md` SC-001)
- [x] T025 Add the Playwright scenarios from `specs/009-partnerships-corporate/quickstart.md` under `frontend/e2e/partnerships-services.spec.ts` for both languages, the three fragments, the unknown fragment, reduced motion, and cumulative layout shift under 0.02 on both pages and under 0.05 while switching or moving to a fragment (`spec.md` SC-003)
- [x] T026 Run the quickstart commands in `specs/009-partnerships-corporate/quickstart.md` and fix any failure in the files those commands cover

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Depends on Setup. Blocks all stories.
- **User Story 1 (Phase 3)**: Depends on Foundational. No dependency on other stories.
- **User Story 2 (Phase 4)**: Depends on Foundational and on the partnerships page from User Story 1, because Schools is a second audience on that page.
- **User Story 3 (Phase 5)**: Depends on Foundational only. It can proceed beside User Story 1.
- **Polish (Phase 6)**: Depends on the stories being delivered.

### User Story Dependencies

- **User Story 1 (P1)**: First deliverable. MVP.
- **User Story 2 (P2)**: Extends the partnerships page. Independently testable once Universities exists.
- **User Story 3 (P2)**: Separate services page. No dependency on the blueprint.

### Within Each User Story

- Tests are written and fail before implementation.
- Content modules before the page that renders them.
- Inquiry submit after the form fields exist.

### Parallel Opportunities

- T003 and T004 can run together.
- T005, T006, and T007 can run together.
- T008 and T009 can run together. T012 can run beside T008.
- T015 can start once Foundational is done.
- T018, T019, and T020 can run together and beside User Story 1 implementation.
- T023 and T024 can run beside each other after the pages exist. T025 follows them because it shares the browser file. T026 runs last.

---

## Parallel Example: User Story 1

```bash
# Failing tests together:
frontend/tests/partnerships-audience.test.ts
frontend/tests/partnerships-blueprint.test.ts
frontend/tests/partnerships-inquiry.test.ts

# Content beside the form shell:
frontend/src/features/partnerships/blueprint.ts
frontend/src/i18n/locales/en/partnerships.json
frontend/src/features/partnerships/InquiryForm.tsx
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 and Phase 2.
2. Complete Phase 3.
3. Stop and run the User Story 1 independent test.
4. Demo the bilingual blueprint and inquiry before adding Schools or corporate sections.

### Incremental Delivery

1. Foundation ready.
2. User Story 1 → dean blueprint and inquiry.
3. User Story 2 → Schools audience on the same page.
4. User Story 3 → services fragments.
5. Polish → Playwright pass from the quickstart.

### Parallel Team Strategy

1. Complete Setup and Foundational together.
2. One person takes User Story 1, then User Story 2.
3. Another person takes User Story 3 as soon as Foundational is done.

---

## Notes

- [P] tasks use different files.
- Do not add a partnership database, mailbox, or payment flow.
- Planning windows are editorial strings. Tests check that each window exists in both languages.
- Field rules live in `specs/009-partnerships-corporate/data-model.md`. Tasks cite those fields instead of copying the rules.

---

## Phase 7: Convergence

- [x] T027 CRITICAL Move partnerships and services copy into `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`, and render it with `useTranslation` from `frontend/src/pages/PartnershipsPage.tsx`, `frontend/src/pages/ServicesPage.tsx`, and `frontend/src/features/partnerships/InquiryForm.tsx` per Constitution VI (contradicts)
- [x] T028 CRITICAL Send the inquiry through `frontend/src/api/client.ts` `apiClient` from `frontend/src/features/partnerships/submitInquiry.ts` so the POST includes credentials and the CSRF token per Constitution III (contradicts)
