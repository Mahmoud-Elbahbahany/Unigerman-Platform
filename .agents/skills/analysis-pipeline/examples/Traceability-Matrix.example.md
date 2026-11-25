# Example (abridged) — Traceability-Matrix.md

# Traceability Matrix — TaskPulse
> Version: 1.0 · Date: 2026-10-10 · Inputs: BRD v1.0, SRS v1.0, SDD v1.0

## 1. Forward Trace
| BR | Requirement | FR / UC | CMP | Coverage |
|---|---|---|---|---|
| BR-001 | Secure sign-in | FR-001 / UC-001 | CMP-001 (Auth) | ✅ Full |
| BR-002 | Create/assign tasks | FR-002 / UC-002 | CMP-002 (Task Manager) | ✅ Full |
| BR-003 | Recurring tasks | FR-005 | CMP-002 (Task Manager) | ✅ Full |
| BR-004 | Free plan cap | FR-007 | CMP-004 (Billing) | ✅ Full |

## 2. Reverse Trace (orphans)
- **FRs with no BR:** none.
- **Components with no FR:** none.

## 3. Coverage Summary
| Metric | Count | % |
|---|---|---|
| BRs fully covered | 4 | 100% |
| BRs partially covered | 0 | 0% |
| BRs with gaps | 0 | 0% |
| Orphan FRs / components | 0 | 0% |

## 4. Recommended Actions
1. Maintain test matrix for FR-001..FR-007 against defined acceptance criteria.
2. Proceed to Sprint 1 implementation planning based on SDD architecture decisions.
