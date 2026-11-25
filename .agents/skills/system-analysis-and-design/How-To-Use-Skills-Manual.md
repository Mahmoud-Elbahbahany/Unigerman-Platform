# How-To-Use-Skills Manual — `system-analysis-and-design` (Enhanced)

> **Audience:** AI agents (Antigravity / agy and compatible agents) and the people who prompt them.
> **Files:** [`SKILL.md`](./SKILL.md) · [`examples/SDD.example.md`](./examples/SDD.example.md) · shared rules [`../_shared/CONVENTIONS.md`](../_shared/CONVENTIONS.md)

## 1. Cheat Sheet

| You want… | Prompt |
|---|---|
| Full blueprint | `Use system-analysis-and-design for /path/to/project.` (it finds `docs/analysis/BRD.md` automatically) |
| Small system | `System design, Lite mode — CLI + SQLite, no UI.` |
| API-first | `System design; generate openapi.yaml too.` |
| Re-architecture | Run `feature-extractor` first. SAD pre-fills Q48–49 from the report |
| One part only | `Generate only SDD §5 Data and §6 API.` |

## 2. What's New Compared with v1

| Area | Enhancement |
|---|---|
| Phase 0 | Now a **real section**, with a question pre-fill table mapping BRD and Feature Report sections to Q-numbers |
| Questions | **Duplicates merged**: security only in 1.8, recovery only in 1.9, environments/CI/containers merged into Q30. Still 50, tagged by depth. New: lifecycle states (Q11), infra budget (Q32), threat context (Q43), OpenAPI opt-in (Q25) |
| Architecture | **C4** Level 1 (SRS §2.1), Level 2 (SDD §2.2), Level 3 (SDD §4.1), with a flowchart fallback |
| Decisions | **ADR files** `adr/ADR-NNN-<slug>.md`, linked from SDD §2.3 and the stack table |
| Security | **STRIDE threat model** table in SDD §8.6 |
| Cost | **Infrastructure cost estimate** in SDD §11 (ranges per environment) |
| Models | **State machines** in SRS §5.4 and per stateful component |
| API | Optional **`openapi.yaml`** (OpenAPI 3.1) generated in Phase 3 |
| Traceability | `Traces To (BR)` on UC/FR, components map to FR and features, SDD §16 summary |

## 3. Inputs and Outputs

**Inputs:** `BRD.md`, `requirements.json`, `Feature-Report.md`, `discovery-answers.md`, user answers.
**Outputs:** `SRS.md`, `SDD.md`, `Technical-Summary.md`, `adr/*.md`, optional `openapi.yaml`, updated `requirements.json`.

## 4. Workflow

```mermaid
flowchart TD
    P["Phase 0: find BRD and Feature Report, pre-fill map, depth"] --> Q["Phase 1: 50 questions, tagged"]
    Q --> M["Phase 2: UC/FR/NFR, ERD, states, CMP, STRIDE, ADRs, cost, risks"]
    M --> D["Phase 3: SRS, SDD, Tech Summary, ADRs, OpenAPI"]
    D --> R["Phase 4: decisions, cost, threats, offers"]
```

## 5. Chaining

`business-analysis` → **system-analysis-and-design** → `analysis-pipeline` Stage 3 builds the full traceability matrix.

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| C4 diagrams don't render | Needs a Mermaid version with C4 support. Ask for the `flowchart` + `subgraph` fallback |
| Questions repeat what the BRD says | Make sure `BRD.md` is in `docs/analysis/` or give its path |
| Too many ADRs | `Only create ADRs for decisions with real alternatives.` |
| Cost numbers look precise | They should be ranges with assumptions. Ask for ± uncertainty |
| No OpenAPI produced | Say yes at Q25, or ask for it in Phase 4 |
