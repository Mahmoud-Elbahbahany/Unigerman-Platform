# Example (abridged) — SDD.md + ADR

> Few-shot anchor. Same fictional project **TaskPulse**. Sections are trimmed.

# System Design Document (SDD)
## System: TaskPulse
> Version: 1.0 · Date: 2026-10-10 · Author: AI Software Architect · Depth: Standard
> Inputs: BRD.md v1.0, Feature-Report.md v1.0

## 2.2 C4 Level 2 — Containers
```mermaid
C4Container
    title TaskPulse — Containers
    Person(member, "Team Member")
    System_Boundary(tp, "TaskPulse") {
        Container(api, "API", "Node.js / Express", "REST endpoints")
        Container(worker, "Reminder Worker", "Node.js", "Sends due-date reminders")
        ContainerDb(db, "Database", "PostgreSQL", "Tasks, users, teams")
    }
    System_Ext(mail, "Email Provider")
    Rel(member, api, "Uses", "HTTPS/JSON")
    Rel(api, db, "Reads/writes", "SQL")
    Rel(worker, db, "Polls due tasks", "SQL")
    Rel(worker, mail, "Sends email", "SMTP API")
```

## 2.3 Key Design Decisions
| ADR | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith instead of microservices | Accepted |
| ADR-002 | PostgreSQL as the primary store | Accepted |

## 8.6 Threat Model — STRIDE
| ID | Component | STRIDE | Threat | L | I | Mitigation | Status |
|---|---|---|---|---|---|---|---|
| TM-001 | API /auth | S | Credential stuffing | 4 | 4 | Rate limit (TC-001) + lockout + MFA option | Partial |
| TM-002 | API /tasks | E | IDOR: accessing another team's task | 3 | 5 | Team-scoped queries, authZ middleware | Planned |

## 11. Infrastructure Cost Estimate
| Env | Resource | Tier | Qty | Est. Monthly (USD) | Assumption |
|---|---|---|---|---|---|
| prod | App container | 1 vCPU / 1 GB | 2 | 25–40 | EU region, on-demand |
| prod | Managed Postgres | 2 vCPU / 4 GB | 1 | 50–80 | 20 GB storage |
| staging | All-in-one VM | 1 vCPU / 2 GB | 1 | 10–15 | — |
| **Total** | | | | **85–135** | ±30% uncertainty, prices as of 2026-10 |

## 16. Traceability Summary
| BR | FR / UC | CMP | Feature |
|---|---|---|---|
| BR-001 | FR-001 / UC-001 | CMP-001 Auth | UF-001 |
| BR-004 | FR-007 | CMP-004 Billing | BZ-001 (Planned) |

---

# ADR-001: Modular monolith instead of microservices
- Status: Accepted · Date: 2026-10-10 · Deciders: Founder
## Context
Team of 2 engineers, fewer than 1k teams expected in year 1, one deployable is preferred.
## Options Considered
| Option | Pros | Cons |
|---|---|---|
| Modular monolith | Simple ops, fast iteration | Scaling is coarse-grained |
| Microservices | Independent scaling | Ops overhead far exceeds team capacity |
## Decision
Modular monolith with enforced module boundaries (Auth, Tasks, Notifications, Billing).
## Consequences
+ One pipeline, one DB. − The reminder worker shares the codebase. Revisit at 10k teams.
## Related: NFR-002, CMP-001..CMP-004
