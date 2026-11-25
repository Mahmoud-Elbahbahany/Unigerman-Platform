# Consolidated Goldfish Review Report: Core Infrastructure Plan

**Target Document**: `specs/001-core-infrastructure/plan.md`  
**Review Execution Mode**: Interactive Full Protocol (Stages 5–9)  
**Goldfish Context**:
- `specs/001-core-infrastructure/spec.md`
- `specs/001-core-infrastructure/tasks.md`
- `.specify/memory/constitution.md`
- `specs/001-core-infrastructure/research.md`
- `specs/001-core-infrastructure/data-model.md`
- `specs/001-core-infrastructure/quickstart.md`
- `specs/001-core-infrastructure/contracts/health-check.json`

---

## Review Stage Deliverables & Status

| Stage | Review Name | Evaluation Lens | Standard Applied | Deliverable Report |
|---|---|---|---|---|
| **Stage 5** | Initial Zoom Out Review | `egm-zoom-out`, `egm-inventive-catalyst` | `zoom-out-standard.md` | [zoom_out_report.md](zoom_out_report.md) |
| **Stage 6** | Comprehension Test | `egm-comprehension` | Self-containment & clarity | [comprehension_report.md](comprehension_report.md) |
| **Stage 7** | Critic Review | `egm-design`, `egm-structural`, `egm-style` | `feature-spec-standard.md` | [critic_report.md](critic_report.md) |
| **Stage 8** | Intermediate Zoom Out | `egm-zoom-out` | `zoom-out-standard.md` | [intermediate_zoom_out_report.md](intermediate_zoom_out_report.md) |
| **Stage 9** | Implementation Readiness | `egm-implementation-readiness`, `egm-codebase-details`, `egm-style` | `implementation-readiness-standard.md` | [implementation_readiness_report.md](implementation_readiness_report.md) |

---

## Consolidated Critical Findings & Action Items

Across all 5 evaluation stages, the autonomous reviewer swarm identified the following high-priority issues that must be addressed prior to or during implementation:

### 1. 🔴 Contract Alignment (`/api/health/`)
* **Reports**: `zoom_out_report.md`, `intermediate_zoom_out_report.md`, `implementation_readiness_report.md`
* **Issue**: `contracts/health-check.json` specifies a nested payload with internal infrastructure metadata (`pool: "pgbouncer"`, latency numbers, release version), which directly contradicts `spec.md` FR-005 mandating a flat 3-field boolean schema (`status`, `database_connected`, `redis_connected`).
* **Required Action**: Update `contracts/health-check.json` and `plan.md` to conform strictly to the minimal 3-field payload.

### 2. 🔴 Phasing & Test Plan Missing in Plan Document
* **Reports**: `implementation_readiness_report.md`
* **Issue**: `plan.md` currently transitions directly from the file tree into complexity tracking without detailing execution phases, stability checkpoints, or explicit test case assertions.
* **Required Action**: Embed the phased execution roadmap and test assertions (or formal cross-references to `tasks.md` and `quickstart.md`) directly into `plan.md`.

### 3. 🟡 Prune Speculative Features & Scope Boundary Creep
* **Reports**: `zoom_out_report.md`, `critic_report.md`, `intermediate_zoom_out_report.md`
* **Issue**: Inclusions of frontend tooling (Node.js, ESLint, Vitest, Playwright), document vault serializers/streaming download actions (when upload APIs are explicitly out-of-scope for milestone 001), and empty clean architecture packages (`backend/core/`) violate YAGNI.
* **Required Action**: Restrict CI quality gates to Python (`ruff`, `pytest`), remove unneeded document vault serializers, and annotate `backend/core/` as forward scaffolding.

### 4. 🟡 Operational Failure Decoupling
* **Reports**: `zoom_out_report.md`, `critic_report.md`
* **Issue**: Synchronous in-database error logging risks recursive failure during database outages.
* **Required Action**: Ensure `PostgreSQLLogHandler` catches database connection exceptions and falls back cleanly to structured JSON emission to `sys.stderr`.
