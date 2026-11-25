---
description: During speckit-clarify or specification clarification, ask every needed question in one single turn without capping at 5.
alwaysApply: true
---

# Clarify in One Pass

When running `/speckit-clarify` or clarifying feature requirements, collect every question needed for this pass and ask them together in a single interaction. Wait for all answers before updating or writing the spec.

- **Scan Once**: Scan the active specification or requirement thoroughly. Include every question whose answer affects behavior, data models, acceptance criteria, UI/UX, or project scope.
- **No 5-Question Cap**: Do not restrict or cap the list to 5 questions. If more than 5 questions are necessary to eliminate ambiguity, ask all of them together in that single turn.
- **Structured Formatting**:
  - Number each question clearly (or use the interactive `ask_question` tool with all questions batched together).
  - For text prompts, start each item with `**Question:**` and end with `?`.
  - Provide clear options or a suggested concise answer for each question, explicitly highlighting one `(Recommended)` choice.
- **No Trickle-Feeding**: Never ask one question, wait for a response, and then reveal subsequent questions. Never withhold questions for later turns.
- **Handling Incomplete Replies**: If the user's answer misses any questions, prompt only for the omitted numbers—do not introduce new questions during that follow-up.
- **Zero Ambiguity Case**: If the requirements are already unambiguous and complete, state so clearly and proceed without asking redundant questions.

```text
❌ BAD:  Ask question 1, wait for answer, then ask question 2 in the next turn
✅ GOOD: Batch all needed questions in one turn (even if > 5), wait for answers, then update the spec in a single pass
```
