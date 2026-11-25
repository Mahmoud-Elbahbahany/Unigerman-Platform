# How-To-Use-Skills Manual — `business-analysis` (Enhanced)

> **Audience:** AI agents (Antigravity / agy and compatible agents) and the people who prompt them.
> **Files:** [`SKILL.md`](./SKILL.md) · [`examples/BRD.example.md`](./examples/BRD.example.md) · shared rules [`../_shared/CONVENTIONS.md`](../_shared/CONVENTIONS.md)

## 1. Cheat Sheet

| You want… | Prompt |
|---|---|
| Full BRD | `Use business-analysis for "<name>" at /path/to/project.` |
| Quick and light | `Business analysis, Lite mode.` |
| All questions at once | `Business analysis in batch mode.` |
| Fill in answers offline | `Write a discovery-answers template for business analysis.` |
| Start from existing code | Run `feature-extractor` first. BA pre-fills from `Feature-Report.md` automatically. |
| Financials | `Include Cost-Benefit and Lean Canvas.` |

## 2. What's New Compared with v1

| Area | Enhancement |
|---|---|
| Setup | **Phase 0**: depth mode, upstream-artifact intake, pre-fill confirmation, open-source check |
| Questions | Tagged `[core]` / `[std]` / `[ent]`. **Lite** asks only `[core]` and infers the rest as `ASM-NNN` |
| New questions | Personas and journey (Q11–12), power/interest (Q14), RACI (Q17), ROI inputs (Q32), **open-source group 1.9** (only when open source) |
| BRD | §5.2 **power/interest `quadrantChart`**, §5.3 RACI, §6.3–6.4 personas and journey, §16 **gantt**, §17 open-source strategy, §18 gap analysis vs. features, MoSCoW + `Traces To` on every BR |
| New docs | `Cost-Benefit.md` (NPV/ROI/payback/sensitivity), `Lean-Canvas.md`, `requirements.json` |
| Output | Defaults to `<project>/docs/analysis/`. Asks before overwriting |

## 3. Inputs and Outputs

**Inputs:** user answers, `Feature-Report.md` / `features.json`, `discovery-answers.md`, user docs.
**Outputs:** `BRD.md`, `Executive-Summary.md`, `requirements.json`, plus optional `Cost-Benefit.md` and `Lean-Canvas.md`.

## 4. Workflow

```mermaid
flowchart TD
    S["Phase 0: depth, upstream intake, pre-fill, OSS check"] --> D["Phase 1: questions by depth tag"]
    D --> A["Phase 2: classify, gaps, power/interest, RACI, SWOT, risks, TEOS, ROI, trace seed"]
    A --> G["Phase 3: BRD, Exec Summary, requirements.json, optional docs"]
    G --> R["Phase 4: review, assumptions, suggest SAD or pipeline"]
```

## 5. Depth Modes

| Mode | Questions asked | Typical use |
|---|---|---|
| Lite | 17 `[core]` (+2 OSS) | Side project, prototype |
| Standard | 35 `[core]`+`[std]` (+5 OSS); 3 `[ent]` optional | Typical product |
| Enterprise | all 38 (+5 OSS) | Regulated or multi-team |

## 6. Chaining

`feature-extractor` → **business-analysis** → `system-analysis-and-design`, or run BA → SAD with `analysis-pipeline`.
SAD reads `BRD.md` and `requirements.json` from `docs/analysis/` automatically.

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| Too many questions | Switch to Lite, or use batch mode / the answers template |
| Invented figures | Should appear as `ASM-NNN` in §9.2. Ask the agent to list the inferred items |
| `quadrantChart`/`gantt` doesn't render | Needs Mermaid ≥ 10. Ask for a table fallback |
| Overwrote an earlier BRD | Shouldn't happen (it asks first). Choose "bump version" to keep `BRD.v1.0.md` |
| OSS section missing | Answer "yes" to the open-source check in Phase 0 |
