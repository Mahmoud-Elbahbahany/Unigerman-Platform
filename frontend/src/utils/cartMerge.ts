export interface CartItemLike {
  productId: string;
  quantity: number;
  maxQuantity?: number;
}

export interface CartMergeResult<T extends CartItemLike> {
  merged: T[];
  droppedProductIds: string[];
}

const DEFAULT_MAX_QUANTITY = 10;

/**
 * Deterministically merges a guest cart into an authenticated account cart:
 * - Shared courses take `max(guest_qty, account_qty)` clamped to the course's quantity cap.
 * - Deleted/unavailable courses (when `availableProductIds` is provided) are silently dropped.
 */
export function mergeGuestAndAccountCart<T extends CartItemLike>(
  guestItems: T[],
  accountItems: T[],
  availableProductIds?: ReadonlySet<string>
): CartMergeResult<T> {
  const byId = new Map<string, T>();
  const dropped = new Set<string>();

  const clampQty = (qty: number, maxQty?: number): number => {
    const cap = maxQty && maxQty > 0 ? maxQty : DEFAULT_MAX_QUANTITY;
    return Math.max(1, Math.min(qty, cap));
  };

  for (const item of accountItems) {
    if (availableProductIds && !availableProductIds.has(item.productId)) {
      dropped.add(item.productId);
      continue;
    }
    byId.set(item.productId, {
      ...item,
      quantity: clampQty(item.quantity, item.maxQuantity),
    });
  }

  for (const item of guestItems) {
    if (availableProductIds && !availableProductIds.has(item.productId)) {
      dropped.add(item.productId);
      continue;
    }
    const existing = byId.get(item.productId);
    if (existing) {
      const cap = existing.maxQuantity ?? item.maxQuantity;
      byId.set(item.productId, {
        ...existing,
        quantity: clampQty(Math.max(existing.quantity, item.quantity), cap),
      });
    } else {
      byId.set(item.productId, {
        ...item,
        quantity: clampQty(item.quantity, item.maxQuantity),
      });
    }
  }

  return {
    merged: Array.from(byId.values()),
    droppedProductIds: Array.from(dropped),
  };
}
