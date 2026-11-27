/**
 * Canonical shopping cart domain types citing data-model.md §1
 */

/**
 * CartItem entity representing an educational service added to the cart
 * Cites: CartItem.productId, CartItem.slug, CartItem.titleEn, CartItem.titleAr,
 * CartItem.unitPriceEgp, CartItem.quantity, CartItem.imageUrl
 */
export interface CartItem {
  /** Unique UUID identifier matching backend Product.id (string) */
  productId: string;

  /** Canonical URL slug of the service for product links */
  slug: string;

  /** English title of the educational service */
  titleEn: string;

  /** Arabic title of the educational service */
  titleAr: string;

  /**
   * Captured unit price in Egyptian Pounds represented as an exact decimal string.
   * Format: /^\d+(\.\d{2})$/ (e.g. "1500.00", "32800.00").
   * Stored at the time the item is added; strictly no JavaScript floating-point numbers.
   */
  unitPriceEgp: string;

  /**
   * Positive integer representing the quantity of booked units.
   * Minimum: 1, Maximum: 10 (enforced by stepper bounds).
   */
  quantity: number;

  /** Optional thumbnail image URL or placeholder indicator */
  imageUrl?: string;
}

/**
 * Undo buffer holding a temporarily removed item for 5 seconds
 * Cites: UndoBufferItem.item, UndoBufferItem.index, UndoBufferItem.expiresAt
 */
export interface UndoBufferItem {
  item: CartItem;
  index: number;
  expiresAt: number; // Epoch timestamp (Date.now() + 5000)
}

/**
 * In-memory client cart state managed by the cart store
 * Cites: CartStoreState.items, CartStoreState.isDrawerOpen, CartStoreState.undoItem
 */
export interface CartStoreState {
  items: CartItem[];
  isDrawerOpen: boolean;
  undoItem: UndoBufferItem | null;
}

/**
 * Computed projections calculated synchronously from cart items
 * Cites: CartComputedSummary.totalItems, CartComputedSummary.subtotalEgp, CartComputedSummary.totalEgp
 */
export interface CartComputedSummary {
  totalItems: number;
  subtotalEgp: string;
  totalEgp: string;
  formattedSubtotalEn: string;
  formattedSubtotalAr: string;
  isEmpty: boolean;
}

/**
 * Transient toast notification interface
 * Cites: ToastNotification.id, ToastNotification.type, ToastNotification.messageEn, ToastNotification.messageAr
 */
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
  durationMs: number;
}
