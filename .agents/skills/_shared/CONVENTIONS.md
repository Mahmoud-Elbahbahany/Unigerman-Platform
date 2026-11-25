# Analysis Conventions (Shared)

Shared rules for every skill in this suite: `feature-extractor`, `business-analysis`,
`system-analysis-and-design`, `analysis-pipeline`. Skills **reference** this file
instead of repeating it. If this file and a skill disagree, the skill-specific rule wins.

---

## 1. Output Location & File Names (X-01)

Default output directory: **`<PROJECT_PATH>/docs/analysis/`** (create it if it doesn't exist).

| Skill | File | Machine-readable twin |
|---|---|---|
| feature-extractor | `Feature-Report.md` | `features.json`, `features.csv` |
| business-analysis | `BRD.md`, `Executive-Summary.md` | `requirements.json` |
| business-analysis (optional) | `Lean-Canvas.md`, `Cost-Benefit.md` | — |
| system-analysis-and-design | `SRS.md`, `SDD.md`, `Technical-Summary.md` | `requirements.json` (FR/NFR/UC added) |
| system-analysis-and-design (optional) | `adr/ADR-NNN-<slug>.md`, `openapi.yaml` | — |
| any (optional) | `discovery-answers.md` (questions answered in batch) | — |
| analysis-pipeline | `Traceability-Matrix.md`, `Pipeline-Log.md` | — |

Rules:
- The user can override the directory or any file name.
- **Never overwrite silently.** If a target file exists, ask: *overwrite*, *bump version*
  (keeps the old file as `<name>.v<old>.md`), or *write under a new name*.
- When updating an existing document, increment the version (1.0 → 1.1 for edits, 2.0 for
  a full re-run) and add a row to Revision History.

---

## 2. Handoff Contract (X-02)

| Skill | Consumes (if present in `docs/analysis/`) | Produces |
|---|---|---|
| feature-extractor | earlier `Feature-Report.md` (for diffs) | `Feature-Report.md`, `features.json/csv`, feature items appended to `requirements.json` (if it exists) |
| business-analysis | `Feature-Report.md`, `features.json`, `discovery-answers.md`, any user docs | `BRD.md`, `Executive-Summary.md`, `requirements.json` |
| system-analysis-and-design | `BRD.md`, `requirements.json`, `Feature-Report.md`, `discovery-answers.md` | `SRS.md`, `SDD.md`, `Technical-Summary.md`, `adr/`, `requirements.json` |
| analysis-pipeline | `BRD.md`, `SRS.md`, `SDD.md`, `requirements.json` | `Traceability-Matrix.md`, `Pipeline-Log.md` |

Before asking questions, every skill **checks `docs/analysis/` for upstream artifacts** and
uses them to pre-fill answers (see §5).

### `requirements.json` schema (append-only across skills)

```json
{
  "project": "Name",
  "version": "1.0",
  "updated": "YYYY-MM-DD",
  "items": [
    {"id": "BR-001", "type": "business", "title": "...", "priority": "High", "moscow": "Must", "source": "BRD.md#7.1", "traces_to": []},
    {"id": "FR-001", "type": "functional", "title": "...", "priority": "High", "moscow": "Must", "source": "SRS.md#3.1", "traces_to": ["BR-001"]},
    {"id": "UF-003", "type": "feature", "title": "...", "status": "Implemented", "source": "src/auth/login.ts:42", "traces_to": ["FR-001"]}
  ]
}
```

---

## 3. ID Formats & Traceability (X-03)

| Prefix | Meaning | Owner skill |
|---|---|---|
| `BR-NNN` | Business requirement | business-analysis |
| `BRL-NNN` | Business rule | business-analysis |
| `RSK-NNN` | Business risk | business-analysis |
| `KPI-NNN` | Success metric | business-analysis |
| `FR-NNN` | Functional requirement | system-analysis-and-design |
| `NFR-NNN` | Non-functional requirement | system-analysis-and-design |
| `UC-NNN` | Use case | system-analysis-and-design |
| `CMP-NNN` | Architecture component | system-analysis-and-design |
| `ADR-NNN` | Architecture decision record | system-analysis-and-design |
| `TRK-NNN` | Technical risk | system-analysis-and-design |
| `TM-NNN` | Threat (STRIDE threat model, SDD §8.6) | system-analysis-and-design |
| `UF-NNN` / `TC-NNN` / `BZ-NNN` | User-facing / Technical / Business feature | feature-extractor |

Trace chain: **`BR → FR/UC → CMP → UF/TC/BZ`**. Each downstream table includes a
`Traces To` column. IDs are stable: never renumber IDs that have been published. Mark them
`Deprecated` instead.

---

## 4. Depth Modes (X-04)

The user picks a mode, or the skill infers one from context and confirms it.

| Mode | When | Questions | Documents |
|---|---|---|---|
| **Lite** | Personal or small project, prototype, CLI, library | Ask only questions tagged **[core]**. Infer the rest and list them as assumptions (`ASM-NNN`) | Shortened templates. Leave out sections that don't apply |
| **Standard** (default) | Typical product or team project | Ask **[core]** + **[std]**. **[ent]** are optional | Full templates. Sections that don't apply are marked "N/A — reason" |
| **Enterprise** | Regulated, multi-team, high-scale | Ask everything | Full templates + all optional deliverables offered |

In every mode, an inferred answer **must** show up in the Assumptions section so the user can
correct it.

---

## 5. Pre-fill & Batch Answering (X-04, X-05)

1. **Pre-fill:** if upstream artifacts or user docs exist, extract answers from them and show
   a table `| Q# | Pre-filled answer | Source |`. Ask the user to confirm or correct it in one reply,
   then ask only the questions that are still unanswered.
2. **Batch mode:** if the user says "batch", "all at once", or gives a
   `discovery-answers.md`, show all remaining questions in one message (or read the file)
   instead of going group by group.
3. **Template:** when asked, write `docs/analysis/discovery-answers.md` with every question
   and an empty `Answer:` line so the user can fill it in offline.
4. Track completeness: `Discovery: 27/35 answered (77%) · 5 pre-filled · 3 skipped`.

---

## 6. Labels

- **Priority:** Critical · High · Medium · Low
- **MoSCoW:** Must · Should · Could · Won't (used together with Priority on every requirement)
- **Feature status:** Implemented · Partial · Planned
- **Evidence confidence (features):** High (code + test/docs) · Medium (code only) · Low (docs/comments only)
- **Dates:** ISO `YYYY-MM-DD`

---

## 7. Document Header & Revision History

```markdown
# <Document Title>
## Project: <Name>
> Version: 1.0 · Date: YYYY-MM-DD · Author: AI <Role> · Depth: Standard
> Inputs: BRD.md v1.0, Feature-Report.md v1.0   <!-- upstream artifacts used -->
```

Every document ends with:

```markdown
## Revision History
| Version | Date | Author | Changes |
|---|---|---|---|
```

---

## 8. Mermaid Rules

- Put quotes around labels that contain `()[]{}:,;` → `A["Label (x)"]`.
- No HTML tags in labels. Use `<br/>` only when line breaks are really needed.
- Pick a diagram type: `flowchart`, `sequenceDiagram`, `erDiagram`, `classDiagram`,
  `stateDiagram-v2`, `mindmap`, `quadrantChart`, `gantt`, `C4Context`/`C4Container`/`C4Component`.
- If a C4 diagram is unlikely to render in the target viewer, fall back to `flowchart` with
  subgraphs.
- Keep each diagram to about 25 nodes. Split larger ones.

---

## 9. Writing Style

- Markdown, strict heading hierarchy, tables for structured data.
- Clear, professional language. Define acronyms in a glossary.
- Never make up facts. Mark inferences as assumptions.
- Treat all user-provided information as confidential.
