# Example (abridged) — BRD.md

> Few-shot anchor. Same fictional project **TaskPulse**, pre-filled from
> `Feature-Report.md`. Sections are trimmed. A real BRD includes every section from SKILL.md.

# Business Requirements Document (BRD)
## Project: TaskPulse
> Version: 1.0 · Date: 2026-10-10 · Author: AI Business Analyst · Depth: Standard
> Inputs: Feature-Report.md v1.0

## 3. Business Objectives
1. Reach 500 active teams within 6 months of public launch (KPI-001).
2. Convert 5% of free teams to the paid plan (KPI-002).

## 5.2 Power/Interest Grid
```mermaid
quadrantChart
    title Stakeholder Power / Interest
    x-axis Low Interest --> High Interest
    y-axis Low Power --> High Power
    quadrant-1 Manage Closely
    quadrant-2 Keep Satisfied
    quadrant-3 Monitor
    quadrant-4 Keep Informed
    Founder: [0.9, 0.95]
    Team Owners: [0.8, 0.6]
    Members: [0.7, 0.3]
    Contributors: [0.5, 0.2]
```

## 7.1 Business Requirements
| ID | Requirement | Priority | MoSCoW | Acceptance Criteria | Traces To (features) |
|---|---|---|---|---|---|
| BR-001 | Members sign in securely | Critical | Must | Login via email + password, session ≤ 24h | UF-001 |
| BR-002 | Teams create and assign tasks | High | Must | Task has assignee, due date, status | UF-002 |
| BR-003 | Recurring tasks | Medium | Should | Daily/weekly rules | UF-003 (Partial) |
| BR-004 | Free plan capped at 3 projects | High | Must | 4th project creation is blocked with upgrade prompt | BZ-001 (Planned) |

## 9.2 Assumptions
| ID | Assumption | Source | Risk if wrong |
|---|---|---|---|
| ASM-001 | Teams average 6 members | inferred | Pricing per seat is miscalibrated |

## 12. Risk Assessment
| ID | Risk | Category | L | I | Score | Mitigation | Owner |
|---|---|---|---|---|---|---|---|
| RSK-001 | Competitors offer a larger free tier | Market | 4 | 3 | 12 | Differentiate on reminders and API | Founder |

## 17. Open-Source Strategy
License: AGPL-3.0 core + paid hosted plan (open-core). Governance: BDFL → maintainers council at 5 regular contributors.

## 18. Gap Analysis vs. Existing Features
- BR-004 has no implementation (BZ-001 Planned). Enforcement is needed before launch.
