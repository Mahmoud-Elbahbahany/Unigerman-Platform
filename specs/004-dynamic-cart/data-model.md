# Data Model: Dynamic Client Shopping Cart & Session State Management

**Branch**: `004-dynamic-cart` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

---

## 1. Domain Entities & State Types

### 1.1 `CartItem`
Represents an individual educational service or module added by a prospective student to their cart.

```typescript
export interface CartItem {
  /** Unique UUID identifier matching the backend catalog product ID */
  productId: string;

  /** Canonical URL slug of the service for product links (e.g. "studienkolleg-t-kurs-prep") */
  slug: string;

  /** English title of the educational service */
  titleEn: string;

  /** Arabic title of the educational service */
  titleAr: string;

  /**
   * Captured unit price in Egyptian Pounds represented as an exact decimal string.
   * Format: /^\d+(\.\d{2})$/ (e.g. "1500.00", "32800.00").
   * Stored at the time the item is added to the cart; not affected by subsequent catalog price changes in this step.
   * Floating-point numbers are strictly forbidden per Constitution Principle I.
   */
  unitPriceEgp: string;

  /**
   * Positive integer representing the quantity of booked units.
   * Minimum: 1, Maximum: 10 (enforced by the stepper bounds).
   */
  quantity: number;

  /** Optional thumbnail image URL or placeholder reference */
  imageUrl?: string;
}
```

### 1.2 `CartStoreState`
Represents the complete in-memory client cart state managed by the cart store.

```typescript
export interface CartStoreState {
  /** Array of active line items. Initializes strictly to [] for fresh sessions (BRL-002) */
  items: CartItem[];

  /** In-memory boolean flag indicating whether the slide-over cart drawer is visible. Not persisted. */
  isDrawerOpen: boolean;

  /** Currently active Undo buffer holding recently removed item for 5 seconds */
  undoItem: UndoBufferItem | null;
}

export interface UndoBufferItem {
  /** The item that was removed */
  item: CartItem;
  /** Index position where the item was previously located */
  index: number;
  /** Epoch millisecond timestamp when the undo toast expires */
  expiresAt: number;
}
```

### 1.3 Computed Cart Selectors / Projections
Derived properties calculated synchronously from `items: CartItem[]`:

```typescript
export interface CartComputedSummary {
  /** Total count of all items across all lines (sum of item.quantity) */
  totalItems: number;

  /**
   * Subtotal in Egyptian Pounds calculated using exact piaster integer math.
   * Represented as an exact decimal string (e.g. "4500.00").
   */
  subtotalEgp: string;

  /**
   * Grand total in Egyptian Pounds (equals subtotalEgp in Step 04; tax/fees handled in Step 07).
   */
  totalEgp: string;

  /** Formatted subtotal string with localized currency suffix ("4,500.00 EGP" or "4,500.00 ج.م") */
  formattedSubtotalEn: string;
  formattedSubtotalAr: string;

  /** Boolean indicating whether the cart has 0 items */
  isEmpty: boolean;
}
```

### 1.4 `ToastNotification`
Represents transient feedback notifications (e.g., "Item Added" or "Item removed — Undo").

```typescript
export interface ToastNotification {
  id: string;
  type: 'success' | 'info' | 'undo';
  messageEn: string;
  messageAr: string;
  action?: {
    labelEn: string;
    labelAr: string;
    onClick: () => void;
  };
  durationMs: number; // e.g. 5000ms for undo
}
```

---

## 2. Storage Persistence Schema (`localStorage`)

### 2.1 Storage Key & Serialization
- **Key**: `unigerman_cart_v1`
- **Scope**: Origin-wide `localStorage` (persists across page reloads, browser restarts, and shared across tabs).
- **Format**: JSON serialized object holding version and items array.

```json
{
  "version": 1,
  "items": [
    {
      "productId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "slug": "studienkolleg-t-kurs-prep",
      "titleEn": "Studienkolleg T-Kurs Preparation",
      "titleAr": "دورة تحضير شتودينكوليج مسار T",
      "unitPriceEgp": "1500.00",
      "quantity": 2,
      "imageUrl": "/api/v1/products/studienkolleg-t-kurs-prep/image/"
    }
  ],
  "updatedAt": 1732708800000
}
```

### 2.2 Fields NOT Persisted to Storage
- `isDrawerOpen`: Defaults to `false` on initial load and route changes.
- `undoItem`: Transient in-memory state; expires on page reload or 5 seconds.
- Derived totals: Dynamically computed on-the-fly to guarantee mathematical consistency.

### 2.3 Storage Validation & Corrupted Payload Recovery
When reading from `localStorage.getItem('unigerman_cart_v1')`:
1. If value is `null`, initialize with empty array `[]`.
2. Wrap `JSON.parse()` in a `try...catch` block.
3. Validate that parsed payload is an object with `items` as an `Array`.
4. Validate each element against `CartItem` schema:
   - `productId` is a non-empty UUID string.
   - `slug`, `titleEn`, `titleAr` are non-empty strings.
   - `unitPriceEgp` is a string matching `/^\d+(\.\d{2})$/`.
   - `quantity` is an integer between `1` and `10`.
5. **Recovery Action**: If any validation rule fails or parsing throws, discard corrupted data, reset store to `items = []`, remove the corrupted storage entry, and emit a non-fatal warning to `console.warn`.

---

## 3. Cart State Lifecycle & State Transitions

```mermaid
stateDiagram-v2
    [*] --> EmptyState: Fresh Session (items = [])

    EmptyState --> ActiveState: addItem(product) [quantity = 1]
    
    state ActiveState {
        [*] --> Browsing
        Browsing --> Stepping: increment() [q < 10] / decrement() [q > 1]
        Stepping --> Browsing: update completed (< 15ms)
        Browsing --> ItemRemoving: decrement() [q = 1] / removeLine()
    }

    ItemRemoving --> ActiveState: undo() clicked within 5s
    ItemRemoving --> ActiveState: 5s timeout expires (items.length > 0)
    ItemRemoving --> EmptyState: 5s timeout expires (items.length = 0)
    
    ActiveState --> ActiveState: StorageEvent (tab sync < 50ms)
    ActiveState --> EmptyState: clearCart() / all items removed
```

### 3.1 Transition Rules
1. **Fresh Session**: New visitor loads platform $\to$ `items` initializes strictly to `[]`.
2. **Item Addition**:
   - If `productId` is not in cart $\to$ append `CartItem` with `quantity = 1`.
   - If `productId` is already in cart $\to$ increment quantity by 1 (up to max 10).
   - Animate cart badge $\to$ trigger "Item Added" toast with "View Cart" action $\to$ dispatch `storage` write.
3. **Quantity Stepper Update**:
   - `increment(productId)`: If `quantity < 10`, `quantity = quantity + 1`. If `quantity === 10`, action is a no-op (button disabled).
   - `decrement(productId)`: If `quantity > 1`, `quantity = quantity - 1`. If `quantity === 1`, trigger item removal workflow.
4. **Item Removal & Undo Affordance**:
   - Remove item from `items` array.
   - Push removed item to in-memory `undoItem` buffer with timestamp `Date.now() + 5000`.
   - Display accessible toast: `"Item removed"` with `"Undo"` button.
   - If user clicks `"Undo"` before expiration $\to$ re-insert item into `items` at original index with original quantity.
   - If 5 seconds elapse or user dismisses toast $\to$ `undoItem` is cleared.
5. **Multi-Tab Sync**:
   - Listener on `window.addEventListener('storage', handleStorageEvent)`.
   - When `event.key === 'unigerman_cart_v1'` $\to$ parse `event.newValue` and update store state in memory, triggering re-renders across all active tab components in < 50ms.

### 3.2 Store Action & Selector Interface
The production `cartStore.ts` singleton and `useCart()` hook expose the following core actions and convenience selectors:
- `addItem(product)`: Appends or increments item quantity bounded at 10.
- `updateQuantity(productId, quantity)`: Updates exact quantity bounded in $[1, 10]$; $\le 0$ triggers removal.
- `increment(productId)`: Convenience wrapper incrementing quantity up to 10.
- `decrement(productId)`: Convenience wrapper decrementing quantity or triggering undo removal.
- `removeItem(productId)`: Removes item with 5-second non-destructive Undo buffer.
- `undoRemove()`: Restores the last removed item using read-modify-write against current storage.
- `clearUndo()`: Immediately dismisses the active undo buffer and cancels timer.
- `clearCart()`: Empties cart and clears `localStorage`.
- `openDrawer()` / `closeDrawer()` / `toggleDrawer()`: Controls slide-over drawer visibility (`isDrawerOpen`).
- `getItemQuantity(productId)`: Selector returning current quantity for a product ID or `0`.
- `getComputed(lang)`: Selector returning precomputed summary metrics (`totalItems`, `subtotalEgp`, `totalEgp`, formatted currency).

---

## 4. Exact Piaster Integer Math Model

To satisfy Constitution Principle I without floating-point math, piaster math utilities are consolidated in `frontend/src/utils/currency.ts`:

```typescript
/**
 * Converts a decimal price string (e.g. "1500.00") to integer piasters (150000).
 */
export function egpToPiasters(priceStr: string | undefined | null): number {
  if (!priceStr) return 0;
  const parts = priceStr.trim().split('.');
  const pounds = parseInt(parts[0], 10) || 0;
  const piasters = parts.length > 1 ? parseInt(parts[1].padEnd(2, '0').slice(0, 2), 10) : 0;
  return pounds * 100 + piasters;
}

/**
 * Converts integer piasters (150000) to standard decimal string ("1500.00").
 */
export function piastersToEgp(piasters: number): string {
  const safePiasters = Math.max(0, Math.round(piasters));
  const pounds = Math.floor(safePiasters / 100);
  const cents = safePiasters % 100;
  return `${pounds}.${cents.toString().padStart(2, '0')}`;
}

/**
 * Computes line total for a cart item in exact decimal string format.
 */
export function computeLineTotalEgp(unitPriceEgp: string, quantity: number): string {
  const unitPiasters = egpToPiasters(unitPriceEgp);
  const totalPiasters = unitPiasters * quantity;
  return piastersToEgp(totalPiasters);
}

/**
 * Computes cart subtotal for an array of items in exact decimal string format.
 */
export function computeCartSubtotalEgp(items: CartItem[]): string {
  const subtotalPiasters = items.reduce((sum, item) => {
    return sum + egpToPiasters(item.unitPriceEgp) * item.quantity;
  }, 0);
  return piastersToEgp(subtotalPiasters);
}
```
