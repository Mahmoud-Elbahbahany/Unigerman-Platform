import { useSyncExternalStore } from 'react';
import { CartItem, CartStoreState, UndoBufferItem, CartComputedSummary } from '../types/cart';
import { loadStoredCart, saveStoredCart, clearStoredCart, CART_STORAGE_KEY } from '../utils/cartStorage';
import { computeCartSubtotalEgp, formatEgpPrice } from '../utils/currency';
import { SupportedLanguage } from '../types/i18n';

/**
 * Singleton state holder for the client shopping cart
 */
class CartStore {
  private state: CartStoreState = {
    items: [],
    isDrawerOpen: false,
    undoItem: null,
  };

  private listeners: Set<() => void> = new Set();
  private undoTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Initial load from storage ensuring clean [] default (BRL-002)
    this.state.items = loadStoredCart();

    // Cross-tab synchronization via DOM storage event (FR-003 & SC-003)
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', this.handleStorageEvent);
      // Ensure mobile background tabs synchronize when refocused
      window.addEventListener('focus', this.handleFocusEvent);
    }
  }

  private handleStorageEvent = (event: StorageEvent): void => {
    if (event.key === CART_STORAGE_KEY) {
      this.reloadFromStorage();
    }
  };

  private handleFocusEvent = (): void => {
    this.reloadFromStorage();
  };

  private reloadFromStorage(): void {
    const freshItems = loadStoredCart();
    // Compare shallow JSON to avoid unnecessary re-renders
    if (JSON.stringify(freshItems) !== JSON.stringify(this.state.items)) {
      this.state = {
        ...this.state,
        items: freshItems,
      };
      this.emitChange();
    }
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  /**
   * Subscribe function compatible with React 19 useSyncExternalStore
   */
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Snapshot selector for useSyncExternalStore
   */
  public getSnapshot = (): CartStoreState => {
    return this.state;
  };

  /**
   * Adds an educational service to the cart or increments existing quantity (max 10)
   */
  public addItem(product: {
    id: string;
    slug: string;
    titleEn: string;
    titleAr: string;
    priceEgp: string;
    imageUrl?: string;
  }): void {
    const existingIndex = this.state.items.findIndex((item) => item.productId === product.id);

    let updatedItems: CartItem[];

    if (existingIndex >= 0) {
      const existingItem = this.state.items[existingIndex];
      // Increment up to ceiling of 10 units (FR-006)
      const newQuantity = Math.min(10, existingItem.quantity + 1);
      if (newQuantity === existingItem.quantity) {
        return; // Already at maximum cap 10
      }
      updatedItems = this.state.items.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: newQuantity } : item
      );
    } else {
      const newItem: CartItem = {
        productId: product.id,
        slug: product.slug,
        titleEn: product.titleEn,
        titleAr: product.titleAr,
        unitPriceEgp: product.priceEgp,
        quantity: 1,
        imageUrl: product.imageUrl,
      };
      updatedItems = [...this.state.items, newItem];
    }

    // Clear undo buffer if re-adding same product
    if (this.state.undoItem && this.state.undoItem.item.productId === product.id) {
      this.clearUndoTimeout();
    }

    this.state = {
      ...this.state,
      items: updatedItems,
      undoItem: this.state.undoItem?.item.productId === product.id ? null : this.state.undoItem,
    };

    saveStoredCart(updatedItems);
    this.emitChange();
  }

  /**
   * Sets exact quantity for a product (bounded between 1 and 10).
   * Setting quantity <= 0 triggers item removal with 5s undo buffer.
   */
  public updateQuantity(productId: string, quantity: number): void {
    if (quantity <= 0) {
      this.removeItem(productId);
      return;
    }

    const boundedQuantity = Math.min(10, Math.max(1, Math.round(quantity)));

    const updatedItems = this.state.items.map((item) =>
      item.productId === productId ? { ...item, quantity: boundedQuantity } : item
    );

    this.state = {
      ...this.state,
      items: updatedItems,
    };

    saveStoredCart(updatedItems);
    this.emitChange();
  }

  public increment(productId: string): void {
    const item = this.state.items.find((i) => i.productId === productId);
    if (item && item.quantity < 10) {
      this.updateQuantity(productId, item.quantity + 1);
    }
  }

  public decrement(productId: string): void {
    const item = this.state.items.find((i) => i.productId === productId);
    if (item && item.quantity > 1) {
      this.updateQuantity(productId, item.quantity - 1);
    }
  }

  /**
   * Removes item from cart and buffers it in undoItem with a 5-second expiration (FR-008 & Principle VI)
   */
  public removeItem(productId: string): void {
    const index = this.state.items.findIndex((item) => item.productId === productId);
    if (index === -1) return;

    const removedItem = this.state.items[index];
    const updatedItems = this.state.items.filter((item) => item.productId !== productId);

    this.clearUndoTimeout();

    const undoBuffer: UndoBufferItem = {
      item: removedItem,
      index,
      expiresAt: Date.now() + 5000,
    };

    this.undoTimer = setTimeout(() => {
      this.clearUndo();
    }, 5000);

    this.state = {
      ...this.state,
      items: updatedItems,
      undoItem: undoBuffer,
    };

    saveStoredCart(updatedItems);
    this.emitChange();
  }

  /**
   * Restores the most recently removed item from the undo buffer.
   * Performs an atomic read-modify-write against localStorage to prevent lost update anomalies across tabs (ACT-M04).
   */
  public undoRemove(): void {
    if (!this.state.undoItem) return;

    const { item, index } = this.state.undoItem;
    this.clearUndoTimeout();

    // Re-read latest items from storage to avoid overwriting concurrent additions from other tabs
    const freshStored = loadStoredCart();
    const exists = freshStored.some((i) => i.productId === item.productId);

    let reconciledItems: CartItem[];
    if (exists) {
      reconciledItems = freshStored;
    } else {
      reconciledItems = [...freshStored];
      const insertAt = Math.min(index, reconciledItems.length);
      reconciledItems.splice(insertAt, 0, item);
    }

    this.state = {
      ...this.state,
      items: reconciledItems,
      undoItem: null,
    };

    saveStoredCart(reconciledItems);
    this.emitChange();
  }

  public clearUndo(): void {
    this.clearUndoTimeout();
    if (this.state.undoItem) {
      this.state = {
        ...this.state,
        undoItem: null,
      };
      this.emitChange();
    }
  }

  private clearUndoTimeout(): void {
    if (this.undoTimer) {
      clearTimeout(this.undoTimer);
      this.undoTimer = null;
    }
  }

  public clearCart(): void {
    this.clearUndoTimeout();
    this.state = {
      items: [],
      isDrawerOpen: false,
      undoItem: null,
    };
    clearStoredCart();
    this.emitChange();
  }

  public openDrawer(): void {
    if (!this.state.isDrawerOpen) {
      this.state = { ...this.state, isDrawerOpen: true };
      this.emitChange();
    }
  }

  public closeDrawer(): void {
    if (this.state.isDrawerOpen) {
      this.state = { ...this.state, isDrawerOpen: false };
      this.emitChange();
    }
  }

  public toggleDrawer(): void {
    this.state = { ...this.state, isDrawerOpen: !this.state.isDrawerOpen };
    this.emitChange();
  }

  public getItemQuantity(productId: string): number {
    const item = this.state.items.find((i) => i.productId === productId);
    return item ? item.quantity : 0;
  }
}

/**
 * Global singleton cart store instance
 */
export const cartStore = new CartStore();

/**
 * Custom React hook providing reactive cart state and actions via useSyncExternalStore
 */
export function useCart() {
  const state = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot);

  const totalItems = state.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalEgp = computeCartSubtotalEgp(state.items);
  const totalEgp = subtotalEgp; // Step 04: grand total equals subtotal

  const getComputed = (_lang: SupportedLanguage = 'en'): CartComputedSummary => ({
    totalItems,
    subtotalEgp,
    totalEgp,
    formattedSubtotalEn: formatEgpPrice(subtotalEgp, 'en'),
    formattedSubtotalAr: formatEgpPrice(subtotalEgp, 'ar'),
    isEmpty: state.items.length === 0,
  });

  return {
    items: state.items,
    isDrawerOpen: state.isDrawerOpen,
    undoItem: state.undoItem,
    totalItems,
    subtotalEgp,
    totalEgp,
    isEmpty: state.items.length === 0,
    getComputed,
    getItemQuantity: (productId: string) => cartStore.getItemQuantity(productId),
    addItem: (product: {
      id: string;
      slug: string;
      titleEn: string;
      titleAr: string;
      priceEgp: string;
      imageUrl?: string;
    }) => cartStore.addItem(product),
    updateQuantity: (productId: string, quantity: number) => cartStore.updateQuantity(productId, quantity),
    increment: (productId: string) => cartStore.increment(productId),
    decrement: (productId: string) => cartStore.decrement(productId),
    removeItem: (productId: string) => cartStore.removeItem(productId),
    undoRemove: () => cartStore.undoRemove(),
    clearUndo: () => cartStore.clearUndo(),
    clearCart: () => cartStore.clearCart(),
    openDrawer: () => cartStore.openDrawer(),
    closeDrawer: () => cartStore.closeDrawer(),
    toggleDrawer: () => cartStore.toggleDrawer(),
  };
}
