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

const STORAGE_PREFIX = 'easybill_uid_';
const LEGACY_STORAGE_PREFIX = 'mazer_billing_uid_';
const DB_NAME = 'mazer_billing_idb_v2';
const STORE_NAME = 'shops';

function safeKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function legacyKey(uid: string): string {
  return `${LEGACY_STORAGE_PREFIX}${uid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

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

export function getBlankSnapshot(shopName = 'My Auto Workshop', phone = ''): ShopSnapshot {
  return {
    settings: {
      ...DEFAULT_SHOP_SETTINGS,
      shopName: shopName.trim() || 'My Auto Workshop',
      phone: phone.trim(),
      address: '',
      whatsapp: phone.replace(/\D/g, ''),
      gstin: '',
      upiId: '',
      nextInvoiceSeq: 1,
    },
    products: [],
    services: INITIAL_SERVICES.map((s) => ({ ...s, updatedAt: new Date().toISOString() })),
    customers: [],
    invoices: [],
    movements: [],
    drafts: [],
    recentItemIds: [],
    activeDraft: null,
  };
}

export function getDemoSnapshot(shopName = 'EasyBill Workshop', phone = ''): ShopSnapshot {
  return {
    settings: {
      ...DEFAULT_SHOP_SETTINGS,
      shopName: shopName.trim() || DEFAULT_SHOP_SETTINGS.shopName,
      phone: phone.trim() || DEFAULT_SHOP_SETTINGS.phone,
    },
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

export function loadUserLocalSnapshot(uid: string): ShopSnapshot | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(safeKey(uid)) || localStorage.getItem(legacyKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ShopSnapshot>;
    if (!parsed || !parsed.settings) return null;
    return {
      settings: { ...DEFAULT_SHOP_SETTINGS, ...parsed.settings },
      products: Array.isArray(parsed.products) ? parsed.products : [],
      services: Array.isArray(parsed.services) ? parsed.services : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      recentItemIds: Array.isArray(parsed.recentItemIds) ? parsed.recentItemIds : [],
      activeDraft: parsed.activeDraft || null,
    };
  } catch {
    return null;
  }
}

export function saveUserLocalSnapshot(uid: string, snapshot: ShopSnapshot): void {
  if (!uid) return;
  const key = safeKey(uid);
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Fallback to IndexedDB if localStorage quota is tight
  }
  openIdb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, key);
    } catch {
      // Ignore idb errors
    }
  });
}

export async function loadUserIdbBackup(uid: string): Promise<ShopSnapshot | null> {
  if (!uid) return null;
  const db = await openIdb();
  if (!db) return null;
  const key = safeKey(uid);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as ShopSnapshot) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function clearUserLocalSnapshot(uid: string): void {
  if (!uid) return;
  const key = safeKey(uid);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
