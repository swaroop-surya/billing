import type {
  Customer,
  DraftBill,
  Invoice,
  Product,
  ServiceItem,
  ShopSettings,
  StockMovement,
} from '../types';
import {
  DEFAULT_SHOP_SETTINGS,
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_MOVEMENTS,
  INITIAL_PRODUCTS,
  INITIAL_SERVICES,
} from './seedData';

export interface ShopSnapshot {
  settings: ShopSettings;
  products: Product[];
  services: ServiceItem[];
  customers: Customer[];
  invoices: Invoice[];
  movements: StockMovement[];
  drafts: DraftBill[];
  recentItemIds: string[];
  activeDraft: DraftBill | null;
}

const STORAGE_KEY = 'mazer_billing_store_v1';
const DB_NAME = 'mazer_billing_idb';
const STORE_NAME = 'kv';

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDefaultSnapshot(): ShopSnapshot {
  return {
    settings: { ...DEFAULT_SHOP_SETTINGS },
    products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
    services: INITIAL_SERVICES.map((s) => ({ ...s })),
    customers: INITIAL_CUSTOMERS.map((c) => ({ ...c, vehicles: [...c.vehicles] })),
    invoices: INITIAL_INVOICES.map((i) => ({ ...i, items: [...i.items], payments: [...i.payments] })),
    movements: INITIAL_MOVEMENTS.map((m) => ({ ...m })),
    drafts: [],
    recentItemIds: ['prod_engine_oil_1l', 'srv_general_service', 'srv_water_service', 'prod_brake_pad'],
    activeDraft: null,
  };
}

export function loadLocalSnapshot(): ShopSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSnapshot();
    const parsed = JSON.parse(raw) as Partial<ShopSnapshot>;
    const defaults = getDefaultSnapshot();
    return {
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      services: Array.isArray(parsed.services) ? parsed.services : defaults.services,
      customers: Array.isArray(parsed.customers) ? parsed.customers : defaults.customers,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : defaults.invoices,
      movements: Array.isArray(parsed.movements) ? parsed.movements : defaults.movements,
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      recentItemIds: Array.isArray(parsed.recentItemIds) ? parsed.recentItemIds : defaults.recentItemIds,
      activeDraft: parsed.activeDraft || null,
    };
  } catch {
    return getDefaultSnapshot();
  }
}

export function saveLocalSnapshot(snapshot: ShopSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Fallback to IndexedDB only when localStorage quota is full (e.g. uploaded logo)
  }
  openIdb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, 'snapshot');
    } catch {
      // Ignore idb errors
    }
  });
}

export async function loadIdbBackup(): Promise<ShopSnapshot | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('snapshot');
      req.onsuccess = () => resolve((req.result as ShopSnapshot) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
