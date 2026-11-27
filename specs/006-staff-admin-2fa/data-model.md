# Data Model: Hardened Staff Administration & Security Subsystem with TOTP 2FA

**Feature Branch**: `006-staff-admin-2fa`  
**Feature Directory**: `specs/006-staff-admin-2fa`  
**Date**: 2026-11-27  
**Status**: Completed  

---

## 1. Entity Overview & Relational Architecture

The data architecture for Step 06 spans privileged staff identity, two-factor authentication credentials, immutable administrative audit logs, customer order status lifecycle management, and administrative refund ledger entries adhering to Constitution Principles I, III, IV, and VII.

```mermaid
erDiagram
    User ||--o| TOTPDevice : "has enrolled"
    User ||--o{ AuditLogEntry : "performed by (actor)"
    User ||--o{ Order : "placed by (student)"
    User ||--o{ DocumentVaultRecord : "owns (student)"
    Order ||--|{ OrderItem : "contains"
    Order ||--o| OrderRefundRecord : "refunded via"
    Product ||--o{ OrderItem : "referenced in"
    User ||--o{ OrderRefundRecord : "authorized by (staff)"

    User {
        uuid id PK
        string email UK
        string password
        string phone
        boolean is_active
        boolean is_staff
        boolean is_superuser
        boolean is_email_verified
        boolean is_totp_enabled
        datetime date_joined
    }

    TOTPDevice {
        int id PK
        uuid user_id FK
        string name
        string key
        int step
        int t0
        int digits
        int tolerance
        boolean confirmed
        datetime created_at
        int last_t
    }

    AuditLogEntry {
        uuid id PK
        uuid user_id FK
        string user_email
        inet ip_address
        datetime action_time
        string content_type
        string object_id
        string object_repr
        string action_flag
        jsonb change_message
    }

    Order {
        uuid id PK
        uuid user_id FK
        string status
        decimal total_egp
        string billing_name
        string billing_country
        boolean terms_agreed
        datetime created_at
        datetime paid_at
    }

    OrderItem {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        int quantity
        decimal unit_price_egp
    }

    OrderRefundRecord {
        uuid id PK
        uuid order_id FK,UK
        decimal amount_egp
        string reason
        uuid refunded_by_id FK
        datetime created_at
    }

    DocumentVaultRecord {
        uuid id PK
        uuid user_id FK
        string document_type
        string filename
        string mime_type
        int file_size_bytes
        bytea file_data
        datetime uploaded_at
    }
```

---

## 2. Detailed Entity Specifications

### 2.1 `User` (`authentication_user`)
The central identity entity for both students and staff, existing in `authentication/infrastructure/models.py`.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUIDField` | Primary Key, `default=uuid.uuid4`, non-editable | Unique identifier preventing enumeration. |
| `email` | `EmailField(254)` | Unique, Indexed, Lowercase Normalized | Primary login credential for students and staff. |
| `password` | `CharField(128)` | Argon2id Hash (`argon2$argon2id$...`) | Argon2 password hash. |
| `phone` | `CharField(32)` | Blank=True, Default="" | Optional contact phone. |
| `is_active` | `BooleanField` | Default=True | User account status. |
| `is_staff` | `BooleanField` | Default=False | Determines access to Django Admin. |
| `is_superuser` | `BooleanField` | Default=False | SuperAdmin role flag (required for price edits). |
| `is_email_verified`| `BooleanField` | Default=False, Indexed | Student verification status flag. |
| `is_totp_enabled` | `BooleanField` | Default=False | Staff TOTP status (set to True when TOTPDevice confirmed). |
| `date_joined` | `DateTimeField` | Default=timezone.now, Indexed | Account creation timestamp. |

---

### 2.2 `TOTPDevice` (`otp_totp_totpdevice`)
Managed via `django-otp` (`django_otp.plugins.otp_totp`), representing an RFC 6238 TOTP authenticator device linked to a staff user.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | Primary Key | Device record ID. |
| `user` | `ForeignKey` | `to=AUTH_USER_MODEL`, `on_delete=CASCADE` | Staff user reference. |
| `name` | `CharField(64)` | Default="default" | Human-readable label for device. |
| `key` | `CharField(80)` | Base32 Encoded Secret | Cryptographic shared secret for RFC 6238. |
| `step` | `PositiveSmallIntegerField` | Default=30 | Time step in seconds. |
| `t0` | `BigIntegerField` | Default=0 | Unix epoch reference time. |
| `digits` | `PositiveSmallIntegerField` | Default=6 | Number of digits in verification code. |
| `tolerance` | `PositiveSmallIntegerField` | Default=1 | Drift tolerance window in steps (±30s). |
| `confirmed` | `BooleanField` | Default=False | Whether device has been verified with a valid code. |
| `created_at` | `DateTimeField` | Default=timezone.now | Device enrollment timestamp. |
| `last_t` | `BigIntegerField` | Default=-1 | Last verified time step (prevents replay attacks). |

**State Transitions**:
- Unconfirmed (`confirmed=False`): Generated upon initial staff login; displayed as QR code and base32 key. Reused across reloads until verified.
- Confirmed (`confirmed=True`): Code verified; activates 2FA requirement on all subsequent logins; sets `User.is_totp_enabled=True`.
- Reset / Deleted: Executed via `python manage.py reset_totp_device <email>`; clears devices and sets `is_totp_enabled=False`.

---

### 2.3 `AuditLogEntry` (`authentication_audit_log`)
Immutable administrative audit record storing create, update, delete, and refund actions performed in Django Admin.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUIDField` | Primary Key, `default=uuid.uuid4` | Unique audit record identifier. |
| `user` | `ForeignKey` | `to=AUTH_USER_MODEL`, `on_delete=SET_NULL`, Null=True | Staff actor reference. |
| `user_email` | `EmailField(254)` | Required, Indexed | Preserves staff email even if user account is deleted. |
| `ip_address` | `GenericIPAddressField` | Required, IPv4 or IPv6 | Client IP captured from trusted proxy `X-Real-IP`. |
| `action_time` | `DateTimeField` | Default=timezone.now, Indexed | Audit timestamp recorded in `Africa/Cairo` context. |
| `content_type` | `CharField(128)` | Indexed | Target model label (e.g. `catalog.Product`, `orders.Order`). |
| `object_id` | `CharField(255)` | Indexed | Primary key string of the affected entity. |
| `object_repr` | `CharField(255)` | Required | Human-readable string representation of target. |
| `action_flag` | `CharField(16)` | Choices: `CREATE`, `UPDATE`, `DELETE`, `REFUND` | Action classification. |
| `change_message` | `JSONField` | Default=dict, Blank=True | Detailed diff of modified fields and values. |

**Immutability Rules**:
- Registered in Django Admin with `has_add_permission=False`, `has_change_permission=False`, and `has_delete_permission=False`.
- No staff user or SuperAdmin can alter or delete rows.

---

### 2.4 `Order` (`orders_order`)
Domain model representing a customer consultation/educational service booking.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUIDField` | Primary Key, `default=uuid.uuid4` | Unique order identifier. |
| `user` | `ForeignKey` | `to=AUTH_USER_MODEL`, `on_delete=SET_NULL`, Null=True | Enrolled student reference (null if account deleted). |
| `status` | `CharField(32)` | Choices: `Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Refunded` | Order lifecycle status. |
| `total_egp` | `DecimalField(10, 2)` | `CheckConstraint(total_egp >= 0)` | Total price in Egyptian Pounds (`NUMERIC(10, 2)`). |
| `billing_name` | `CharField(255)` | Blank=True, Default="" | Customer billing contact name. |
| `billing_country` | `CharField(64)` | Default="Egypt" | Customer billing country. |
| `terms_agreed` | `BooleanField` | Default=False | Affirmative consent to terms and conditions. |
| `created_at` | `DateTimeField` | Default=timezone.now, Indexed | Order placement timestamp. |
| `paid_at` | `DateTimeField` | Null=True, Blank=True | Payment completion timestamp from webhook. |

**Allowed Order Status Transitions**:

```mermaid
stateDiagram-v2
    [*] --> Draft : Customer initializes cart
    Draft --> Pending_Payment : Customer initiates checkout
    Pending_Payment --> Paid : Payment webhook commits (Step 08)
    Pending_Payment --> Cancelled : Staff cancels / customer abandons
    Paid --> Refunded : Staff processes full refund in Admin
    Paid --> [*] : Fulfillment completed
    Cancelled --> [*] : Terminal state
    Refunded --> [*] : Terminal state
```

*Rules*:
1. `Pending_Payment` → `Cancelled`: Permitted for staff in Django Admin.
2. `Paid` → `Refunded`: Permitted for staff in Django Admin; creates `OrderRefundRecord`.
3. `Paid` → `Cancelled`: Strictly forbidden.
4. `Refunded` and `Cancelled`: Terminal states. No further transitions permitted.
5. `Paid`: Set strictly by the payment gateway webhook; staff cannot manually transition an unpaid order to `Paid`.

---

### 2.5 `OrderItem` (`orders_order_item`)
Represents an individual educational service or consultation line item inside an `Order`.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUIDField` | Primary Key, `default=uuid.uuid4` | Line item identifier. |
| `order` | `ForeignKey` | `to=Order`, `on_delete=CASCADE`, `related_name='items'` | Owning order reference. |
| `product` | `ForeignKey` | `to=catalog.Product`, `on_delete=PROTECT` | Referenced catalog service. |
| `quantity` | `PositiveIntegerField` | Default=1, `CheckConstraint(quantity > 0)` | Item quantity. |
| `unit_price_egp`| `DecimalField(10, 2)` | `CheckConstraint(unit_price_egp >= 0)` | Price at booking time in EGP (`NUMERIC(10, 2)`). |

---

### 2.6 `OrderRefundRecord` (`orders_refund_record`)
Administrative platform ledger record capturing service refund compliance under Egyptian Consumer Protection Law 181/2018.

| Field Name | Type | Constraints / Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUIDField` | Primary Key, `default=uuid.uuid4` | Refund record UUID. |
| `order` | `OneToOneField` | `to=Order`, `on_delete=PROTECT`, `related_name='refund_record'` | Target order (exactly one refund per order). |
| `amount_egp` | `DecimalField(10, 2)` | Required, equals `order.total_egp` | Refunded amount in EGP (`NUMERIC(10, 2)`). |
| `reason` | `TextField` | Required, non-empty | Administrative reason for refund under Law 181/2018. |
| `refunded_by` | `ForeignKey` | `to=AUTH_USER_MODEL`, `on_delete=SET_NULL`, Null=True | Staff user who authorized the refund. |
| `created_at` | `DateTimeField` | Default=timezone.now, Indexed | Refund execution timestamp in `Africa/Cairo`. |

**Validation Rules**:
- `amount_egp` MUST equal the full order `total_egp`. Partial refunds are rejected with a validation error.
- An order can only possess one `OrderRefundRecord`.
- Initiating a refund does not dispatch an external Paymob API call (ledger adjustment only).
