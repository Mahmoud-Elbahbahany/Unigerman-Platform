# Research: Institutional Partnerships and Corporate Sectors

## Decision: Static bilingual copy, not a content service

**Rationale**: The blueprint, school offer, and three corporate sections are fixed executive copy. Shipping them in the existing English and Arabic dictionaries avoids a new API, database, and staff editor, which this feature excludes.

**Alternatives considered**: A CMS or Django page model. Rejected because the constitution keeps staff editing out of the public SPA and this feature does not need runtime authoring.

## Decision: Audience state stays in memory

**Rationale**: The spec requires Universities on first open and forbids changing the partnerships address when the visitor switches to Schools. React state meets the 20ms switch target and keeps shared links on the dean view.

**Alternatives considered**: `?audience=schools` or a hash. Rejected because a shareable school address would violate the clarified address rule.

## Decision: Fragment scroll after layout, with reduced motion

**Rationale**: Direct visits to `#cars`, `#agriculture`, and `#events` must land on the heading after images settle, and reduced-motion users must jump. An unknown fragment leaves the visitor at the top and does not throw.

**Alternatives considered**: Browser-default hash jumps only. Rejected because late-loading images can stop short of the heading, which the spec forbids.

## Decision: Inquiry payload is contracted now and stored later

**Rationale**: The visitor must complete institution, role, audience, and intent on this page. Acceptance happens only when the later shared lead path accepts that payload. A missing or failing path shows retry. This feature does not add a mailbox, CRM, or payment.

**Alternatives considered**: `mailto:` or a local outbox. Rejected because the spec requires a received-or-retry result from the shared lead path.

## Decision: Planning windows are editorial strings

**Rationale**: Each of the eight steps shows one guidance window in both languages. Tests assert presence, order, and dictionary parity, not a frozen month count.
