# Client Data Model & State Architecture: React 19 Client SPA Foundation & Localization

**Feature**: `003-spa-foundation-i18n`  
**Date**: 2026-11-26  
**Status**: Completed  
**Spec Reference**: [spec.md](spec.md)

---

## 1. Domain Entities & TypeScript Models

The client application models domain entities received from the Django REST Framework backend API (`backend/catalog/`), preserving camelCase serialization and strict type boundaries.

```mermaid
classDiagram
    class SupportedLanguage {
        <<enumeration>>
        EN ("en")
        AR ("ar")
    }

    class TextDirection {
        <<enumeration>>
        LTR ("ltr")
        RTL ("rtl")
    }

    class LocaleConfig {
        +SupportedLanguage code
        +TextDirection direction
        +string htmlLang
        +string displayName
        +string fontFamily
    }

    class Category {
        +string id
        +string nameEn
        +string nameAr
        +number sortOrder
    }

    class Product {
        +string id
        +string slug
        +string categoryId
        +string titleEn
        +string titleAr
        +string descriptionEn
        +string descriptionAr
        +string priceEgp
        +boolean hasImage
        +boolean isActive
        +string createdAt
    }

    class CatalogState {
        +Category[] categories
        +Product[] allProducts
        +string? selectedCategoryId
        +boolean isLoading
        +boolean isError
        +Error? error
    }

    LocaleConfig --> SupportedLanguage
    LocaleConfig --> TextDirection
    CatalogState --> Category
    CatalogState --> Product
```

### 1.1 Core TypeScript Interfaces (`frontend/src/types/catalog.ts`)

```typescript
/**
 * Supported UI languages across the application.
 */
export type SupportedLanguage = 'en' | 'ar';

/**
 * Text directionality for layout mirroring.
 */
export type TextDirection = 'ltr' | 'rtl';

/**
 * Locale configuration attributes.
 */
export interface LocaleConfig {
  code: SupportedLanguage;
  direction: TextDirection;
  htmlLang: string;
  displayName: string;
  fontFamily: string;
}

/**
 * Category entity as delivered by GET /api/v1/categories/
 */
export interface Category {
  id: string; // Slug identifier, e.g. "german-language"
  nameEn: string;
  nameAr: string;
  sortOrder: number;
}

/**
 * Product entity as delivered by GET /api/v1/products/ and GET /api/v1/products/:slug/
 */
export interface Product {
  id: string; // UUID string
  slug: string; // Unique URL slug
  categoryId: string; // Category slug reference
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceEgp: string; // Exact decimal string, e.g. "450.00", "32800.00"
  hasImage: boolean;
  isActive: boolean;
  createdAt: string; // ISO 8601 timestamp string
}

/**
 * Paginated API envelope for GET /api/v1/products/
 */
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/**
 * Projection of a category for interactive category filter pills.
 */
export interface CategoryPillViewModel {
  id: string;
  label: string; // Localized name according to active language
  sortOrder: number;
  isSelected: boolean;
}

/**
 * Projection of a product card for catalog grid display.
 */
export interface ProductCardViewModel {
  id: string;
  slug: string;
  categoryId: string;
  categoryName: string; // Localized category name
  title: string; // Localized title
  description: string; // Localized description
  priceFormatted: string; // e.g. "450.00 EGP" or "450.00 ج.م"
  imageUrl: string | null; // e.g. "/api/v1/products/:slug/image/" or fallback
  hasImage: boolean;
}
```

---

## 2. Screen State Modeling & Lifecycle Transitions

Per Constitution Principle VI, every remote-data-dependent screen must implement a formal state machine covering the four mandatory states plus action pending and partial failure resilience.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading : Navigation / Mount
    Loading --> Error : API Failure / Network Timeout
    Loading --> Empty : Response Empty (results.length == 0)
    Loading --> Success : Response Populated (results.length > 0)
    
    Success --> PendingAction : User Triggers Action (e.g. Filter/Button)
    PendingAction --> Success : Action Completed
    
    Success --> PartialFailure : Card Image Fails
    PartialFailure --> Success : Fallback Rendered
    
    Error --> Loading : User Clicks "Retry"
    Empty --> Success : User Clicks "Show All Services" / Resets Filter
```

### 2.1 State Representations

```typescript
/**
 * Generic Async State Envelope
 */
export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; error: Error; retry: () => void }
  | { status: 'empty'; message: string; actionLabel?: string; onAction?: () => void }
  | { status: 'success'; data: T };
```

1. **`loading`**:
   - Displays accessible skeleton cards or skeleton detail views.
   - Skeletons use CSS pulse animation (`animate-pulse`), strictly honoring `prefers-reduced-motion` (replacing animation with static opacity).
   - Zero layout shift: skeletons exactly match the dimensions and aspect ratio of loaded cards.
2. **`empty`**:
   - Rendered when `data.results.length === 0` (e.g. a category with zero products or search without matches).
   - Shows an accessible illustration, descriptive message in active language, and a CTA button ("Show All Services").
3. **`error`**:
   - Rendered when network fails, 502 Bad Gateway occurs, or product slug returns 404.
   - Shows a structured error card with friendly copy ("We couldn't connect to UniGerman servers. Please check your connection.") and an accessible "Retry" button.
4. **`success`**:
   - Renders verified components with all accessibility markup (ARIA landmarks, alt text, focus rings).
5. **`pending`**:
   - Triggered during button actions: button disables pointer events and renders an accessible inline SVG spinner while maintaining its dimensions.
6. **`partialFailure`**:
   - Isolated card failure: if an individual product image fails to load or binary streaming fails, an accessible default SVG placeholder renders without blanking the catalog grid.

---

## 3. Localization Data Model (`i18next`)

Translation files reside under `frontend/src/locales/{lang}/translation.json`.

```mermaid
flowchart LR
    URL["URL Path Prefix (/:lang/)"] --> RouteHook["useLanguage Hook"]
    RouteHook --> I18nInstance["i18next Instance"]
    I18nInstance --> DOM["document.documentElement<br/>dir='ltr|rtl'<br/>lang='en|ar'"]
    I18nInstance --> CatalogChrome["Interface Chrome Strings<br/>(Nav, Footer, Buttons, States)"]
    API["DRF Backend API"] --> LocalizedFields["Product & Category Data<br/>(titleEn / titleAr)<br/>(nameEn / nameAr)"]
```

### 3.1 Dictionary Key Structure (`translation.json`)

```json
{
  "nav": {
    "home": "Home",
    "catalog": "Services & Programs",
    "about": "About UniGerman",
    "contact": "Contact Us",
    "languageSwitch": "العربية"
  },
  "catalog": {
    "title": "Study in Germany - Educational Services",
    "subtitle": "Discover 100 standardized packages and consultations for German university admission and visa preparation.",
    "allCategories": "All Services",
    "emptyCategoryTitle": "No services found in this category",
    "emptyCategoryDesc": "There are currently no active services under this category. Please explore our other offerings.",
    "resetFilter": "Show All Services",
    "priceSuffix": "EGP",
    "viewDetails": "View Details"
  },
  "states": {
    "loading": "Loading catalog services...",
    "connectionError": "We couldn't connect to UniGerman servers. Please check your connection.",
    "retry": "Try Again",
    "serviceNotFound": "Service Not Found",
    "serviceNotFoundDesc": "The requested educational service could not be located or is no longer available.",
    "backToCatalog": "Back to Services Catalog"
  },
  "footer": {
    "copyright": "© 2026 UniGerman Platform. All rights reserved.",
    "monetaryNotice": "All prices are fixed and listed in Egyptian Pounds (EGP)."
  }
}
```

---

## 4. Client Validation Rules & Contracts

1. **Exact Currency Representation**:
   - Price must be validated as a non-empty string matching `/^\d+\.\d{2}$/`.
   - Floating-point calculations (`parseFloat`, `* 1`, `Number()`) are strictly forbidden in client components.
2. **Slug Formatting**:
   - Slugs must match `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`. Invalid slug characters trigger immediate client-side redirection to the 404 view.
3. **Touch Target Dimensions**:
   - All interactive controls (`<button>`, `<a>`, category pill `<button>`) must meet or exceed 44 CSS pixels in height and width (`min-h-[44px] min-w-[44px]`).
4. **Viewport Overflow Boundaries**:
   - Page container width must not exceed 100vw at 375px. Horizontal scroll (`document.documentElement.scrollWidth > window.innerWidth`) is strictly prohibited and tested via automated scripts.
