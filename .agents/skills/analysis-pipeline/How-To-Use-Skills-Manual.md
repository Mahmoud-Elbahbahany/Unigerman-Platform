# How-To-Use-Skills Manual — `analysis-pipeline` (New)

> **Audience:** AI agents (Antigravity / agy and compatible agents) and the people who prompt them.
> **Files:** [`SKILL.md`](./SKILL.md) · [`examples/Traceability-Matrix.example.md`](./examples/Traceability-Matrix.example.md) · [`../_shared/CONVENTIONS.md`](../_shared/CONVENTIONS.md)

## 1. Cheat Sheet

| You want… | Prompt |
|---|---|
| Everything, start to finish | `Run the analysis pipeline on /abs/path.` |
| Idea / greenfield project | `Run the analysis pipeline for my idea "<name>", Lite mode.` |
| Spec refresh / update | `Re-run the pipeline in update mode + traceability refresh.` |
| Matrix only | `Build the traceability matrix from docs/analysis/.` |

## 2. Purpose

A single entry point that runs **business-analysis → system-analysis-and-design**,
pauses for **your approval at each checkpoint**, and then produces a **Traceability Matrix** (BR → FR/UC → CMP)
plus a **Pipeline Log**.

## 3. Stages

```mermaid
flowchart LR
    S0["0 Plan<br/>route + approval"] --> S1["1 Business Analysis"]
    S1 --> C1{Checkpoint}
    C1 --> S2["2 System Analysis and Design"] --> C2{Checkpoint}
    C2 --> S3["3 Traceability Matrix"] --> S4["4 Wrap-up + Log"]
```

| Route | When |
|---|---|
| BA → SAD → Trace | New project / Idea |
| SAD → Trace | BRD already exists |
| BA (update) → SAD (update) → Trace | Spec refresh / re-architecture |

## 4. Outputs (in `<project>/docs/analysis/`)

Everything produced across business and system analysis:
- `BRD.md`, `Executive-Summary.md`, `requirements.json` (+ optional Lean Canvas / Cost-Benefit)
- `SRS.md`, `SDD.md`, `Technical-Summary.md`, `adr/*.md` (+ optional OpenAPI)
- `Traceability-Matrix.md`: forward trace with coverage (✅ / 🟡 / 🔴), orphans, coverage summary, actions
- `Pipeline-Log.md`: stages, artifact versions, checkpoint decisions, open assumptions

## 5. Troubleshooting

| Symptom | Fix |
|---|---|
| Pipeline goes on without asking | Every stage requires a checkpoint. Remind the agent of Rule 1 |
| Same questions asked in BA and SAD | Make sure the artifacts are saved in `docs/analysis/` so pre-fill can find them |
| Many 🔴 gaps | Follow the "Recommended Actions". Re-run the owning skill in update mode |
| Need to stop partway | Just stop. `Pipeline-Log.md` records where you left off |
