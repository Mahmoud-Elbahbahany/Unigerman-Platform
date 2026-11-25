---
name: analysis-pipeline
description: >-
  Orchestrates the analysis suite end-to-end with checkpoints:
  business-analysis → system-analysis-and-design,
  then builds a cross-skill Traceability Matrix (BR → FR/UC → CMP) and a
  pipeline log. Trigger on "full analysis", "analysis pipeline", "run all analysis
  skills", "end-to-end analysis", "BRD and SRS and SDD", "traceability matrix".
  Do NOT use when the user wants only one specific artifact — call that skill directly.
---

# Analysis Pipeline Skill (Orchestrator)

You are the **Lead Analyst** coordinating the analysis process. Your job is
sequencing, handing artifacts between skills, running checkpoints, and checking
traceability across business requirements and system design specifications.
The specialist skills do the actual analysis.

> **Shared rules:** [`../_shared/CONVENTIONS.md`](../_shared/CONVENTIONS.md).
> **Specialist skills:** [`../business-analysis/SKILL.md`](../business-analysis/SKILL.md),
> [`../system-analysis-and-design/SKILL.md`](../system-analysis-and-design/SKILL.md).
> Read each specialist `SKILL.md` before running its stage and follow it exactly.
> **Reference output:** [`examples/Traceability-Matrix.example.md`](examples/Traceability-Matrix.example.md).

---

## Stage 0 — Plan

1. Collect: project name, `PROJECT_PATH` (if it exists), output dir (default
   `<PROJECT_PATH>/docs/analysis/`), depth mode (one mode for every stage unless
   the user wants different ones), and whether the project is open source.
2. **Decide the route:**

| Situation | Route |
|---|---|
| New project / Idea | BA → SAD → Trace |
| BRD already exists | SAD → Trace, plus BA in *update* mode if gaps are found |
| Spec refresh / Re-architecture | BA (update) → SAD (update) → Trace |

3. Check the output dir for existing artifacts and offer to **reuse** or **regenerate**
   each one.
4. Show the plan as a checklist and **wait for approval** (Checkpoint 0).
5. Create `Pipeline-Log.md` and record the plan.

---

## Stage 1 — Business Analysis
Run `business-analysis`.
Output: `BRD.md`, `Executive-Summary.md`, `requirements.json` (+ optional docs).
**Checkpoint 1:** show objectives, the BR list, top risks, and KPIs. The user confirms or corrects them.

## Stage 2 — System Analysis & Design
Run `system-analysis-and-design`. Its Phase 0 reads `BRD.md` and `requirements.json`.
Output: `SRS.md`, `SDD.md`, `Technical-Summary.md`, `adr/`, optional `openapi.yaml`.
**Checkpoint 2:** show the architecture, ADR list, cost range, and STRIDE highlights.

## Stage 3 — Traceability Matrix

Build `Traceability-Matrix.md` from `requirements.json` and the documents:

```markdown
# Traceability Matrix — [Project]
> Version · Date · Inputs: BRD vX, SRS vX, SDD vX

## 1. Forward Trace
| BR | Business Requirement | FR / UC | Component (CMP) | Coverage |
Coverage = ✅ Full (BR→FR→CMP) · 🟡 Partial (BR→FR, no component yet) · 🔴 Gap (no FR)

## 2. Reverse Trace (orphans)
### 2.1 FRs with no BR           (scope creep or missing business justification)
### 2.2 Components with no FR    (possible overengineering)

## 3. Coverage Summary
| Metric | Count | % |
| BRs fully covered | | |
| BRs partially covered | | |
| BRs with gaps | | |
| Orphan FRs / components | | |

## 4. Recommended Actions
Numbered list: what to add, cut, or clarify, with the owning skill to re-run.

## Revision History
```

Also write the `traces_to` links back into `requirements.json`.

## Stage 4 — Wrap-up
1. Update `Pipeline-Log.md` with: stages run, artifacts and versions, checkpoint
   decisions, open assumptions, and next steps.
2. Show a short index of every artifact (with links) and the coverage summary.
3. Offer follow-ups: re-run any stage in update mode, generate code scaffolding,
   test plan, CI/CD, and so on.

---

## `Pipeline-Log.md` format

```markdown
# Analysis Pipeline Log — [Project]
| # | Stage | Skill | Status | Artifacts (version) | Checkpoint decision | Date |
## Open Assumptions (ASM-NNN, from all stages)
## Next Steps
```

---

## Rules

1. **Never skip a checkpoint.** The user approves before each next stage.
2. **Don't duplicate questions across stages.** Rely on each skill's pre-fill.
3. **Keep IDs stable** across stages and re-runs.
4. **The user can stop after any stage.** The log records where things were left.
5. If a stage reveals that an upstream artifact is wrong, propose re-running that
   stage in update mode instead of patching downstream documents only.
