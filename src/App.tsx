import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  FilePlus2,
  History,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  Moon,
  Package,
  ReceiptText,
  Settings,
  Sun,
  Users,
  WifiOff,
  Wrench,
} from 'lucide-react';
import type {
  AppTab,
  CartItem,
  Customer,
  DraftBill,
  Invoice,
  MoreSection,
  PaymentMethod,
  Product,
  ServiceItem,
  ShopSettings,
  StockMovement,
} from './types';
import {
  auth,
  completeGoogleRedirect,
  formatAuthError,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  getBlankSnapshot,
  getDemoSnapshot,
  loadUserIdbBackup,
  loadUserLocalSnapshot,
  saveUserLocalSnapshot,
  type ShopSnapshot,
} from './lib/offlineStorage';
import { DEFAULT_SHOP_SETTINGS } from './lib/seedData';
import {
  pullShopData,
  pushCustomer,
  pushInvoiceCreate,
  pushInvoicePaymentUpdate,
  pushProduct,
  pushService,
  pushShopSettings,
  pushStockMovement,
  removeProductCloud,
  removeServiceCloud,
  seedCloudWorkspace,
} from './lib/cloudSync';
import {
  calculateBillingTotals,
  formatDateTime,
  formatINR,
  generateId,
  generateInvoiceNumber,
} from './lib/format';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AuthGate, ShopOnboarding } from './components/AuthGate';
import { HomeView } from './components/HomeView';
import { BillingView, createEmptyDraft } from './components/BillingView';
import { InventoryView } from './components/InventoryView';
import { ServicesView } from './components/ServicesView';
import { CustomersView } from './components/CustomersView';
import { HistoryView } from './components/HistoryView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { InvoiceModal } from './components/InvoiceModal';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [drafts, setDrafts] = useState<DraftBill[]>([]);
  const [recentItemIds, setRecentItemIds] = useState<string[]>([]);
  const [activeBill, setActiveBill] = useState<DraftBill>(createEmptyDraft(DEFAULT_SHOP_SETTINGS));

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [moreSection, setMoreSection] = useState<MoreSection | null>(null);
  const [billingInitialPicker, setBillingInitialPicker] = useState<'product' | 'service' | 'custom' | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'billing' | 'lookup'>('billing');
  const [prefillBarcode, setPrefillBarcode] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [justCreatedInvoice, setJustCreatedInvoice] = useState(false);
  const [removedStack, setRemovedStack] = useState<CartItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [syncing, setSyncing] = useState(false);
  const finalizingRef = useRef(false);
  const hydratedUidRef = useRef<string | null>(null);
  const isOnline = useOnlineStatus();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const applySnapshot = useCallback((snap: ShopSnapshot) => {
    setSettings(snap.settings);
    setProducts(snap.products);
    setServices(snap.services);
    setCustomers(snap.customers);
    setInvoices(snap.invoices);
    setMovements(snap.movements);
    setDrafts(snap.drafts || []);
    setRecentItemIds(snap.recentItemIds || []);
    setActiveBill(snap.activeDraft || createEmptyDraft(snap.settings));
  }, []);

  const resetInMemoryWorkspace = useCallback(() => {
    hydratedUidRef.current = null;
    setNeedsOnboarding(false);
    setSelectedInvoice(null);
    setRemovedStack([]);
    setActiveTab('home');
    setMoreSection(null);
    setSettings(DEFAULT_SHOP_SETTINGS);
    setProducts([]);
    setServices([]);
    setCustomers([]);
    setInvoices([]);
    setMovements([]);
    setDrafts([]);
    setRecentItemIds([]);
    setActiveBill(createEmptyDraft(DEFAULT_SHOP_SETTINGS));
  }, []);

  // Apply light / dark theme cleanly on <html>
  useEffect(() => {
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark);
  }, [settings.theme]);

  // Persist immediately so half-finished bills are never lost when leaving the app
  useEffect(() => {
    if (!user || needsOnboarding || hydratedUidRef.current !== user.uid) return;
    const persistNow = () => {
      saveUserLocalSnapshot(user.uid, {
        settings,
        products,
        services,
        customers,
        invoices,
        movements,
        drafts,
        recentItemIds,
        activeDraft: activeBill,
      });
    };
    persistNow();
    window.addEventListener('pagehide', persistNow);
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') persistNow();
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', persistNow);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [user, needsOnboarding, settings, products, services, customers, invoices, movements, drafts, recentItemIds, activeBill]);

  const loadWorkspaceForUser = useCallback(
    async (currentUser: User, showSyncToast = false) => {
      const uid = currentUser.uid;
      setLoadingWorkspace(true);
      setNeedsOnboarding(false);

      // 1. Load this Gmail owner's cached local/IndexedDB snapshot first for instant offline access
      let localSnap = loadUserLocalSnapshot(uid);
      if (!localSnap) {
        localSnap = await loadUserIdbBackup(uid);
      }
      if (localSnap) {
        applySnapshot(localSnap);
        hydratedUidRef.current = uid;
      }

      // 2. If online, fetch this owner's private cloud data from Firestore (/shops/{uid})
      if (navigator.onLine) {
        setSyncing(true);
        try {
          // Push any pending offline invoices belonging to this UID first
          const pendingInvoices = localSnap?.invoices.filter((i) => i.pendingSync) || [];
          for (const inv of pendingInvoices) {
            await pushInvoiceCreate(uid, inv);
          }

          const remote = await pullShopData(uid);
          if (!remote.exists) {
            if (localSnap) {
              // Push existing local shop for this owner to cloud
              await seedCloudWorkspace(
                uid,
                localSnap.settings,
                localSnap.products,
                localSnap.services,
                localSnap.customers,
                localSnap.invoices,
              );
              hydratedUidRef.current = uid;
              if (showSyncToast) showToast('Local workspace synced to cloud.');
            } else {
              // Brand-new Gmail user — show quick onboarding setup
              setNeedsOnboarding(true);
            }
          } else {
            const mergedInvoices = (() => {
              const map = new Map<string, Invoice>();
              for (const i of remote.invoices) map.set(i.id, i);
              for (const i of localSnap?.invoices || []) {
                if (i.pendingSync && !map.has(i.id)) map.set(i.id, { ...i, pendingSync: false });
              }
              return [...map.values()].sort(
                (a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime(),
              );
            })();

            const nextSnap: ShopSnapshot = {
              settings: { ...DEFAULT_SHOP_SETTINGS, ...(remote.settings || {}) },
              products: remote.products,
              services: remote.services,
              customers: remote.customers,
              invoices: mergedInvoices,
              movements: remote.movements,
              drafts: localSnap?.drafts || [],
              recentItemIds: localSnap?.recentItemIds || [],
              activeDraft: localSnap?.activeDraft || null,
            };
            applySnapshot(nextSnap);
            saveUserLocalSnapshot(uid, nextSnap);
            hydratedUidRef.current = uid;
            if (showSyncToast) showToast('Shop data synced for ' + (currentUser.email || 'your account'));
          }
        } catch (err) {
          console.error('Cloud load error:', err);
          if (!localSnap) {
            // Let user onboard/start offline cleanly if cloud is unreachable on first login
            setNeedsOnboarding(true);
          } else if (showSyncToast) {
            showToast('Offline — showing your saved local data.');
          }
        } finally {
          setSyncing(false);
        }
      } else if (!localSnap) {
        setNeedsOnboarding(true);
      }

      setLoadingWorkspace(false);
    },
    [applySnapshot, showToast],
  );

  // Firebase Auth listener (first gate!) + handle mobile redirect return
  useEffect(() => {
    testFirestoreConnection().catch(() => undefined);
    completeGoogleRedirect().catch((err) => {
      setAuthError(formatAuthError(err));
    });
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        loadWorkspaceForUser(currentUser, false);
      } else {
        resetInMemoryWorkspace();
        setLoadingWorkspace(false);
      }
    });
    return () => unsub();
  }, [loadWorkspaceForUser, resetInMemoryWorkspace]);

  // Auto-sync pending offline invoices when internet returns
  useEffect(() => {
    if (isOnline && user && hydratedUidRef.current === user.uid && invoices.some((i) => i.pendingSync)) {
      loadWorkspaceForUser(user, true);
    }
  }, [isOnline, user, invoices, loadWorkspaceForUser]);

  const handleOnboardingComplete = async (shopName: string, phone: string, withSampleData: boolean) => {
    if (!user) return;
    setOnboardingBusy(true);
    const snap = withSampleData ? getDemoSnapshot(shopName, phone) : getBlankSnapshot(shopName, phone);
    applySnapshot(snap);
    saveUserLocalSnapshot(user.uid, snap);
    hydratedUidRef.current = user.uid;

    if (navigator.onLine) {
      try {
        await seedCloudWorkspace(user.uid, snap.settings, snap.products, snap.services, snap.customers, snap.invoices);
      } catch (err) {
        console.error('Seed cloud workspace error:', err);
        showToast('Saved locally — will sync to cloud when online.');
      }
    }

    setOnboardingBusy(false);
    setNeedsOnboarding(false);
    showToast(`Welcome to ${snap.settings.shopName}!`);
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setAuthError(formatAuthError(err));
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch {
      // ignore
    }
    resetInMemoryWorkspace();
  };

  const markRecent = (id: string) => {
    setRecentItemIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 12));
  };

  // Cart Operations
  const handleAddProductToCart = useCallback((product: Product) => {
    markRecent(product.id);
    setActiveBill((prev) => {
      const existing = prev.items.find((i) => i.itemType === 'product' && i.refId === product.id);
      if (existing) {
        return {
          ...prev,
          items: prev.items.map((i) => (i.lineId === existing.lineId ? { ...i, qty: i.qty + 1 } : i)),
        };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            lineId: generateId('line'),
            itemType: 'product',
            refId: product.id,
            name: product.name,
            qty: 1,
            unitPrice: product.sellingPrice,
            originalPrice: product.sellingPrice,
            purchaseCost: product.purchasePrice,
            gstRate: product.gstRate ?? 0,
            hsnCode: product.hsnCode,
            barcode: product.barcode,
            availableStock: product.stock,
          },
        ],
      };
    });
  }, []);

  const handleAddServiceToCart = useCallback((service: ServiceItem) => {
    markRecent(service.id);
    setActiveBill((prev) => {
      const existing = prev.items.find((i) => i.itemType === 'service' && i.refId === service.id);
      if (existing) {
        return {
          ...prev,
          items: prev.items.map((i) => (i.lineId === existing.lineId ? { ...i, qty: i.qty + 1 } : i)),
        };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            lineId: generateId('line'),
            itemType: 'service',
            refId: service.id,
            name: service.name,
            qty: 1,
            unitPrice: service.defaultPrice,
            originalPrice: service.defaultPrice,
            purchaseCost: 0,
            gstRate: 0,
          },
        ],
      };
    });
  }, []);

  const handleAddCustomItem = (item: { itemType: 'product' | 'service'; name: string; unitPrice: number; qty: number }) => {
    setActiveBill((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          lineId: generateId('line'),
          itemType: item.itemType,
          name: item.name,
          qty: item.qty,
          unitPrice: item.unitPrice,
          originalPrice: item.unitPrice,
          purchaseCost: 0,
          gstRate: 0,
          isCustom: true,
        },
      ],
    }));
  };

  const handleUpdateCartItem = (lineId: string, patch: Partial<CartItem>) => {
    setActiveBill((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.lineId === lineId ? { ...i, ...patch } : i)),
    }));
  };

  const handleRemoveCartItem = (lineId: string) => {
    setActiveBill((prev) => {
      const found = prev.items.find((i) => i.lineId === lineId);
      if (found) setRemovedStack((st) => [found, ...st].slice(0, 5));
      return { ...prev, items: prev.items.filter((i) => i.lineId !== lineId) };
    });
  };

  const handleUndoRemove = () => {
    setRemovedStack((st) => {
      if (st.length === 0) return st;
      const [restore, ...rest] = st;
      setActiveBill((prev) => ({ ...prev, items: [...prev.items, restore] }));
      return rest;
    });
  };

  const handleBarcodeScan = (code: string): { found: boolean; label: string; qty?: number } => {
    const clean = code.trim();
    const match = products.find((p) => !p.isArchived && p.barcode.trim() === clean);
    if (!match) {
      return { found: false, label: 'Product not found' };
    }
    if (scannerMode === 'lookup') {
      showToast(`Found: ${match.name} (${formatINR(match.sellingPrice)} · Stock ${match.stock})`);
      setActiveTab('inventory');
      return { found: true, label: `${match.name} · ${formatINR(match.sellingPrice)}` };
    }
    const existing = activeBill.items.find((i) => i.itemType === 'product' && i.refId === match.id);
    const nextQty = existing ? existing.qty + 1 : 1;
    handleAddProductToCart(match);
    setActiveTab('billing');
    return { found: true, label: `${match.name} (${formatINR(match.sellingPrice)})`, qty: nextQty };
  };

  // Inventory CRUD
  const handleSaveProduct = (product: Product, isNew: boolean, addToBillAfter?: boolean) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      return exists ? prev.map((p) => (p.id === product.id ? product : p)) : [product, ...prev];
    });
    if (user && isOnline) {
      pushProduct(user.uid, product, isNew).catch(() => undefined);
    }
    if (addToBillAfter) {
      handleAddProductToCart(product);
      setActiveTab('billing');
      showToast(`Registered & added "${product.name}" to bill.`);
    }
  };

  const handleUpdateInventoryPrice = (productId: string, newPrice: number) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    handleSaveProduct({ ...target, sellingPrice: newPrice, updatedAt: new Date().toISOString() }, false);
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    if (user && isOnline) removeProductCloud(user.uid, id).catch(() => undefined);
  };

  const handleAdjustStock = (productId: string, delta: number, note: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const updated: Product = {
      ...target,
      stock: Math.max(0, target.stock + delta),
      updatedAt: new Date().toISOString(),
    };
    const mov: StockMovement = {
      id: generateId('mov'),
      productId: target.id,
      productName: target.name,
      type: delta >= 0 ? 'restock' : 'adjustment',
      quantityDelta: delta,
      note,
      createdAt: new Date().toISOString(),
    };
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    setMovements((prev) => [mov, ...prev].slice(0, 200));
    if (user && isOnline) {
      pushProduct(user.uid, updated, false).catch(() => undefined);
      pushStockMovement(user.uid, mov).catch(() => undefined);
    }
  };

  const handleBulkImportProducts = (incoming: Product[]): number => {
    const existingBarcodes = new Set(products.map((p) => p.barcode.trim()).filter(Boolean));
    const fresh: Product[] = [];
    for (const p of incoming) {
      const bc = p.barcode.trim();
      if (bc && existingBarcodes.has(bc)) continue;
      if (bc) existingBarcodes.add(bc);
      fresh.push(p);
    }
    if (fresh.length > 0) {
      setProducts((prev) => [...fresh, ...prev]);
      if (user && isOnline) {
        fresh.slice(0, 30).forEach((p) => pushProduct(user.uid, p, true).catch(() => undefined));
      }
    }
    return fresh.length;
  };

  // Service CRUD
  const handleSaveService = (service: ServiceItem) => {
    setServices((prev) => {
      const exists = prev.some((s) => s.id === service.id);
      return exists ? prev.map((s) => (s.id === service.id ? service : s)) : [service, ...prev];
    });
    if (user && isOnline) pushService(user.uid, service).catch(() => undefined);
  };

  const handleDeleteService = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
    if (user && isOnline) removeServiceCloud(user.uid, id).catch(() => undefined);
  };

  // Hold / Resume Drafts
  const handleHoldBill = () => {
    if (activeBill.items.length === 0) return;
    const label = activeBill.vehicleReg || activeBill.customerName || `Bill (${activeBill.items.length} items)`;
    const held: DraftBill = {
      ...activeBill,
      id: generateId('draft'),
      label,
      savedAt: new Date().toISOString(),
    };
    setDrafts((prev) => [held, ...prev]);
    setActiveBill(createEmptyDraft(settings));
    setRemovedStack([]);
    showToast(`Held "${label}" in Drafts.`);
  };

  const handleResumeDraft = (draft: DraftBill) => {
    if (activeBill.items.length > 0) {
      handleHoldBill();
    }
    setActiveBill({ ...draft });
    setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
    setActiveTab('billing');
  };

  // Finalize Bill
  const handleFinalizeBill = (payload: { paymentMethod: PaymentMethod; amountPaid: number; note: string }) => {
    if (finalizingRef.current || activeBill.items.length === 0) return;
    finalizingRef.current = true;

    try {
      const totals = calculateBillingTotals(
        activeBill.items,
        activeBill.additionalCharges,
        activeBill.discountType,
        activeBill.discountValue,
        activeBill.taxEnabled,
        activeBill.taxRate,
        activeBill.roundEnabled,
      );

      const invDate = new Date().toISOString();
      const invNumber = generateInvoiceNumber(settings.invoicePrefix, settings.nextInvoiceSeq);
      const amountPaid = totals.grandTotal;
      const balanceDue = 0;
      const paymentStatus = 'Paid' as const;

      let customerId: string | undefined;
      let updatedCustomer: Customer | null = null;
      const cleanName = activeBill.customerName.trim();
      const cleanPhone = activeBill.customerPhone.trim();
      const cleanReg = activeBill.vehicleReg.trim().toUpperCase();

      if (cleanName || cleanPhone || cleanReg) {
        const existing = customers.find(
          (c) =>
            (cleanPhone && c.phone === cleanPhone) ||
            (cleanReg && c.vehicles.some((v) => v.regNumber.toUpperCase() === cleanReg)),
        );
        if (existing) {
          const nextVehicles = [...existing.vehicles];
          if (cleanReg && !nextVehicles.some((v) => v.regNumber.toUpperCase() === cleanReg)) {
            nextVehicles.push({
              regNumber: cleanReg,
              type: activeBill.vehicleType,
              model: activeBill.vehicleModel.trim(),
            });
          }
          updatedCustomer = {
            ...existing,
            name: cleanName || existing.name,
            phone: cleanPhone || existing.phone,
            vehicles: nextVehicles,
            totalSpent: existing.totalSpent + totals.grandTotal,
            outstandingBalance: existing.outstandingBalance + balanceDue,
            visitCount: existing.visitCount + 1,
            lastVisit: invDate,
          };
          customerId = existing.id;
          setCustomers((prev) => prev.map((c) => (c.id === existing.id ? updatedCustomer! : c)));
        } else {
          updatedCustomer = {
            id: generateId('cust'),
            name: cleanName || cleanReg || cleanPhone,
            phone: cleanPhone,
            vehicles: cleanReg
              ? [{ regNumber: cleanReg, type: activeBill.vehicleType, model: activeBill.vehicleModel.trim() }]
              : [],
            totalSpent: totals.grandTotal,
            outstandingBalance: balanceDue,
            visitCount: 1,
            lastVisit: invDate,
            notes: '',
          };
          customerId = updatedCustomer.id;
          setCustomers((prev) => [updatedCustomer!, ...prev]);
        }
      }

      const invoice: Invoice = {
        id: generateId('inv'),
        invoiceNumber: invNumber,
        invoiceDate: invDate,
        customerId,
        customerName: cleanName,
        customerPhone: cleanPhone,
        vehicleReg: cleanReg,
        vehicleType: activeBill.vehicleType,
        vehicleModel: activeBill.vehicleModel.trim(),
        notes: activeBill.notes.trim(),
        items: activeBill.items.map((it) => ({ ...it })),
        productSubtotal: totals.productSubtotal,
        serviceSubtotal: totals.serviceSubtotal,
        additionalCharges: activeBill.additionalCharges,
        discountType: activeBill.discountType,
        discountValue: activeBill.discountValue,
        discountAmount: totals.discountAmount,
        taxEnabled: activeBill.taxEnabled,
        taxRate: activeBill.taxRate,
        taxAmount: totals.taxAmount,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
        amountPaid,
        balanceDue,
        paymentMethod: payload.paymentMethod,
        paymentStatus,
        payments:
          amountPaid > 0
            ? [{ id: generateId('pay'), amount: amountPaid, method: payload.paymentMethod, paidAt: invDate, note: payload.note }]
            : [],
        pendingSync: Boolean(user && !isOnline),
      };

      const newMovements: StockMovement[] = [];
      const changedProducts: Product[] = [];
      setProducts((prev) =>
        prev.map((p) => {
          const sold = activeBill.items
            .filter((i) => i.itemType === 'product' && i.refId === p.id)
            .reduce((s, i) => s + i.qty, 0);
          if (sold <= 0) return p;
          const nextProd = { ...p, stock: Math.max(0, p.stock - sold), updatedAt: invDate };
          changedProducts.push(nextProd);
          newMovements.push({
            id: generateId('mov'),
            productId: p.id,
            productName: p.name,
            type: 'sale',
            quantityDelta: -sold,
            referenceInvoice: invNumber,
            note: 'Invoice sale',
            createdAt: invDate,
          });
          return nextProd;
        }),
      );

      setInvoices((prev) => [invoice, ...prev]);
      if (newMovements.length > 0) setMovements((prev) => [...newMovements, ...prev].slice(0, 200));

      const nextSettings = { ...settings, nextInvoiceSeq: settings.nextInvoiceSeq + 1 };
      setSettings(nextSettings);
      setActiveBill(createEmptyDraft(nextSettings));
      setRemovedStack([]);
      setSelectedInvoice(invoice);
      setJustCreatedInvoice(true);

      if (user && isOnline) {
        pushInvoiceCreate(user.uid, invoice).catch(() => undefined);
        pushShopSettings(user.uid, nextSettings).catch(() => undefined);
        if (updatedCustomer) pushCustomer(user.uid, updatedCustomer).catch(() => undefined);
        changedProducts.forEach((p) => pushProduct(user.uid, p, false).catch(() => undefined));
        newMovements.forEach((m) => pushStockMovement(user.uid, m).catch(() => undefined));
      }
    } finally {
      finalizingRef.current = false;
    }
  };

  const handleRecordPayment = (invoiceId: string, amount: number, method: PaymentMethod, note: string) => {
    let updatedInv: Invoice | null = null;
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextPaid = Math.min(inv.grandTotal, Math.round((inv.amountPaid + amount) * 100) / 100);
        const nextBalance = Math.max(0, Math.round((inv.grandTotal - nextPaid) * 100) / 100);
        updatedInv = {
          ...inv,
          amountPaid: nextPaid,
          balanceDue: nextBalance,
          paymentMethod: method,
          paymentStatus: nextBalance === 0 ? 'Paid' : 'Partially Paid',
          payments: [
            ...inv.payments,
            { id: generateId('pay'), amount, method, paidAt: new Date().toISOString(), note },
          ],
        };
        return updatedInv;
      }),
    );

    if (updatedInv) {
      setSelectedInvoice(updatedInv);
      if (user && isOnline) {
        pushInvoicePaymentUpdate(user.uid, updatedInv).catch(() => undefined);
      }
    }
  };

  const handleDuplicateAsDraft = (inv: Invoice) => {
    setActiveBill({
      ...createEmptyDraft(settings),
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      vehicleReg: inv.vehicleReg,
      vehicleType: inv.vehicleType || 'Two-Wheeler (Bike)',
      vehicleModel: inv.vehicleModel,
      notes: inv.notes,
      items: inv.items.map((it) => ({ ...it, lineId: generateId('line') })),
      taxEnabled: inv.taxEnabled,
      taxRate: inv.taxRate,
      discountType: inv.discountType,
      discountValue: inv.discountValue,
      additionalCharges: inv.additionalCharges,
    });
    setActiveTab('billing');
    showToast(`Copied ${inv.invoiceNumber} into a new draft.`);
  };

  const handleSaveSettings = (next: ShopSettings) => {
    setSettings(next);
    if (user && isOnline) pushShopSettings(user.uid, next).catch(() => undefined);
  };

  const handleExportBackup = (): ShopSnapshot => ({
    settings,
    products,
    services,
    customers,
    invoices,
    movements,
    drafts,
    recentItemIds,
    activeDraft: activeBill,
  });

  const handleImportBackup = (data: ShopSnapshot) => {
    if (data.settings) setSettings(data.settings);
    if (Array.isArray(data.products)) setProducts(data.products);
    if (Array.isArray(data.services)) setServices(data.services);
    if (Array.isArray(data.customers)) setCustomers(data.customers);
    if (Array.isArray(data.invoices)) setInvoices(data.invoices);
    if (Array.isArray(data.movements)) setMovements(data.movements);
    if (Array.isArray(data.drafts)) setDrafts(data.drafts);
    if (user && isOnline) {
      seedCloudWorkspace(
        user.uid,
        data.settings || settings,
        data.products || [],
        data.services || [],
        data.customers || [],
        data.invoices || [],
      ).catch(() => undefined);
    }
  };

  // --- MANDATORY MULTI-TENANT AUTH GATES ---
  if (!authReady || (user && loadingWorkspace)) {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col items-center justify-center gap-4 p-6">
        <img src="/icon.svg" alt="EasyBill" className="w-14 h-14 rounded-2xl shadow-lg" />
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
          <span>{user ? `Opening ${user.email || 'your shop'}...` : 'Starting EasyBill...'}</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        authError={authError}
        signingIn={signingIn}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleRedirect={handleGoogleRedirectSignIn}
      />
    );
  }

  if (needsOnboarding) {
    return (
      <ShopOnboarding
        userEmail={user.email || ''}
        userDisplayName={user.displayName || ''}
        busy={onboardingBusy}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  const lowStockList = products.filter((p) => !p.isArchived && p.stock <= p.minStock);

  const navigate = (tab: AppTab, sub: MoreSection | null = null) => {
    setActiveTab(tab);
    setMoreSection(sub);
  };

  const toggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    handleSaveSettings({ ...settings, theme: nextTheme });
  };

  const sidebarItems: Array<{ label: string; icon: React.ComponentType<{ className?: string }>; active: boolean; onClick: () => void }> = [
    { label: 'Home', icon: Home, active: activeTab === 'home', onClick: () => navigate('home') },
    { label: 'Billing', icon: FilePlus2, active: activeTab === 'billing', onClick: () => navigate('billing') },
    { label: 'Inventory', icon: Package, active: activeTab === 'inventory', onClick: () => navigate('inventory') },
    { label: 'Bill History', icon: ReceiptText, active: activeTab === 'history', onClick: () => navigate('history') },
    { label: 'Services', icon: Wrench, active: activeTab === 'more' && moreSection === 'services', onClick: () => navigate('more', 'services') },
    { label: 'Customers', icon: Users, active: activeTab === 'more' && moreSection === 'customers', onClick: () => navigate('more', 'customers') },
    { label: 'Reports', icon: BarChart3, active: activeTab === 'more' && moreSection === 'reports', onClick: () => navigate('more', 'reports') },
    { label: 'Alerts', icon: AlertTriangle, active: activeTab === 'more' && moreSection === 'alerts', onClick: () => navigate('more', 'alerts') },
    { label: 'Settings', icon: Settings, active: activeTab === 'more' && moreSection === 'settings', onClick: () => navigate('more', 'settings') },
  ];

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] dark:bg-[#0B0F19] text-[#1F2937] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-[#111827] text-white z-40 border-r border-white/5">
        <div className="px-5 py-4 flex items-center gap-3 border-b border-white/10">
          <img src="/icon.svg" alt="EasyBill" className="w-8 h-8 rounded-lg shrink-0" />
          <span className="font-bold text-lg tracking-tight whitespace-nowrap truncate" style={{ fontFamily: 'var(--font-display)' }}>
            EasyBill
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={item.onClick}
                className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  item.active
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.label === 'Alerts' && lowStockList.length > 0 && (
                  <span className="ml-auto text-xs font-bold text-[#F97316] tabular-nums">{lowStockList.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2.5">
          <div className="px-2 py-1.5 rounded-xl bg-white/5 flex items-center gap-2.5">
            {user.photoURL ? (
              <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-7 h-7 rounded-full shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-[#2563EB] flex items-center justify-center text-xs font-bold shrink-0">
                {(user.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-white truncate">{user.displayName || 'Shop Owner'}</p>
              <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
            </div>
            <button
              onClick={handleSignOut}
              title="Switch Gmail / Sign Out"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between px-2 py-0.5 text-xs text-slate-400">
            <span>{isOnline ? 'Online · Synced' : 'Offline Mode'}</span>
            <button onClick={toggleTheme} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300" aria-label="Toggle theme">
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-60">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-13 lg:h-14 bg-[#111827] text-white px-4 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-md lg:hidden shrink-0" />
            <span
              className="text-base font-bold tracking-tight whitespace-nowrap truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {activeTab === 'home'
                ? settings.shopName
                : activeTab === 'billing'
                ? 'Billing'
                : activeTab === 'inventory'
                ? 'Inventory'
                : activeTab === 'history'
                ? 'Bill History'
                : moreSection
                ? moreSection.charAt(0).toUpperCase() + moreSection.slice(1)
                : 'More'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" /> Offline
              </span>
            )}
            <button
              onClick={toggleTheme}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200"
              aria-label="Toggle light or dark mode"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => navigate('more', 'settings')}
              className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full overflow-hidden ring-1 ring-white/20"
              title={user.email || 'Account'}
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-7 h-7 object-cover" />
              ) : (
                <span className="w-7 h-7 bg-[#2563EB] flex items-center justify-center text-xs font-bold">
                  {(user.email || 'U')[0].toUpperCase()}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Global Floating Toast */}
        {toast && (
          <div className="fixed top-16 right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-2.5 rounded-xl bg-[#111827] text-white text-xs font-semibold shadow-xl border border-white/10 text-center sm:text-left">
            {toast}
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <HomeView
              shopName={settings.shopName}
              invoices={invoices}
              products={products}
              activeBill={activeBill}
              drafts={drafts}
              onCreateBill={() => {
                if (activeBill.items.length > 0) {
                  handleHoldBill();
                } else {
                  setActiveBill(createEmptyDraft(settings));
                }
                navigate('billing');
              }}
              onContinueActiveBill={() => navigate('billing')}
              onDiscardActiveBill={() => {
                setActiveBill(createEmptyDraft(settings));
                setRemovedStack([]);
                showToast('Unfinished bill cleared.');
              }}
              onResumeDraft={handleResumeDraft}
              onDeleteDraft={(id) => setDrafts((prev) => prev.filter((d) => d.id !== id))}
              onViewHistory={() => navigate('history')}
              onOpenInvoice={(inv) => {
                setJustCreatedInvoice(false);
                setSelectedInvoice(inv);
              }}
              onOpenAlerts={() => navigate('more', 'alerts')}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              settings={settings}
              products={products}
              services={services}
              customers={customers}
              drafts={drafts}
              recentItemIds={recentItemIds}
              billState={activeBill}
              initialPicker={billingInitialPicker}
              onClearInitialPicker={() => setBillingInitialPicker(null)}
              onUpdateBill={(patch) => setActiveBill((prev) => ({ ...prev, ...patch }))}
              onAddProduct={handleAddProductToCart}
              onAddService={handleAddServiceToCart}
              onAddCustomItem={handleAddCustomItem}
              onUpdateCartItem={handleUpdateCartItem}
              onRemoveCartItem={handleRemoveCartItem}
              onUndoRemove={handleUndoRemove}
              canUndo={removedStack.length > 0}
              onUpdateInventoryPrice={handleUpdateInventoryPrice}
              onOpenScanner={() => {
                setScannerMode('billing');
                setScannerOpen(true);
              }}
              onHoldBill={handleHoldBill}
              onResumeDraft={handleResumeDraft}
              onDeleteDraft={(id) => setDrafts((prev) => prev.filter((d) => d.id !== id))}
              onClearBill={() => {
                setActiveBill(createEmptyDraft(settings));
                setRemovedStack([]);
              }}
              onFinalizeBill={handleFinalizeBill}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={products}
              prefillBarcode={prefillBarcode}
              onClearPrefillBarcode={() => setPrefillBarcode(null)}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onAdjustStock={handleAdjustStock}
              onBulkImport={handleBulkImportProducts}
              onOpenScannerLookup={() => {
                setScannerMode('lookup');
                setScannerOpen(true);
              }}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              invoices={invoices}
              onOpenInvoice={(inv) => {
                setJustCreatedInvoice(false);
                setSelectedInvoice(inv);
              }}
            />
          )}

          {activeTab === 'more' && !moreSection && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">More Tools</h1>
                <button
                  onClick={handleSignOut}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Switch Account
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signed in as <strong>{user.email}</strong>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { id: 'services', title: 'Service Catalog', desc: `${services.filter((s) => !s.isArchived).length} editable rates`, icon: Wrench, color: 'text-[#2563EB]' },
                  { id: 'customers', title: 'Customers & Vehicles', desc: `${customers.length} tracked records`, icon: Users, color: 'text-[#16A34A]' },
                  { id: 'reports', title: 'Sales & Profit Reports', desc: 'Charts, profit, CSV & PDF', icon: BarChart3, color: 'text-[#2563EB]' },
                  { id: 'alerts', title: 'Low-Stock Alerts', desc: `${lowStockList.length} item(s) need restock`, icon: AlertTriangle, color: 'text-[#F97316]' },
                  { id: 'movements', title: 'Stock Movements', desc: `${movements.length} audit entries`, icon: History, color: 'text-slate-600 dark:text-slate-300' },
                  { id: 'settings', title: 'Settings', desc: 'Shop details, UPI QR, backup & support', icon: Settings, color: 'text-slate-600 dark:text-slate-300' },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      onClick={() => setMoreSection(card.id as MoreSection)}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left flex items-center gap-3.5 min-h-[76px] transition-colors"
                    >
                      <Icon className={`w-6 h-6 shrink-0 ${card.color}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{card.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{card.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'more' && moreSection && (
            <div className="space-y-4">
              <button
                onClick={() => setMoreSection(null)}
                className="lg:hidden text-xs font-semibold text-[#2563EB] min-h-[36px] inline-flex items-center gap-1"
              >
                ← Back to More
              </button>

              {moreSection === 'services' && (
                <ServicesView
                  services={services}
                  onSaveService={handleSaveService}
                  onDeleteService={handleDeleteService}
                  onQuickAddToBill={(srv) => {
                    handleAddServiceToCart(srv);
                    navigate('billing');
                    showToast(`Added "${srv.name}" to bill.`);
                  }}
                />
              )}

              {moreSection === 'customers' && (
                <CustomersView
                  customers={customers}
                  invoices={invoices}
                  settings={settings}
                  onOpenInvoice={(inv) => {
                    setJustCreatedInvoice(false);
                    setSelectedInvoice(inv);
                  }}
                />
              )}

              {moreSection === 'reports' && (
                <ReportsView invoices={invoices} products={products} settings={settings} />
              )}

              {moreSection === 'settings' && (
                <SettingsView
                  settings={settings}
                  user={user}
                  syncing={syncing}
                  onSaveSettings={handleSaveSettings}
                  onSignIn={handleGoogleSignIn}
                  onSignOut={handleSignOut}
                  onSyncNow={() => loadWorkspaceForUser(user, true)}
                  onExportBackup={handleExportBackup}
                  onImportBackup={handleImportBackup}
                />
              )}

              {moreSection === 'alerts' && (
                <div className="space-y-3">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">Low-Stock Alerts</h1>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {lowStockList.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">All stock levels are healthy.</div>
                    ) : (
                      lowStockList.map((p) => (
                        <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              {p.category} · Min alert: {p.minStock}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`text-sm font-bold tabular-nums ${p.stock <= 0 ? 'text-[#DC2626]' : 'text-[#F97316]'}`}>
                              {p.stock <= 0 ? 'Out of stock' : `${p.stock} left`}
                            </span>
                            <button
                              onClick={() => handleAdjustStock(p.id, Math.max(10, p.minStock * 2), 'Quick restock')}
                              className="min-h-[38px] px-3 rounded-lg bg-[#2563EB] text-white text-xs font-bold whitespace-nowrap"
                            >
                              + Restock
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {moreSection === 'movements' && (
                <div className="space-y-3">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">Stock Movements</h1>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {movements.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">No stock movements logged yet.</div>
                    ) : (
                      movements.map((m) => (
                        <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{m.productName}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {m.type.toUpperCase()}
                              {m.referenceInvoice ? ` · ${m.referenceInvoice}` : ''}
                              {m.note ? ` · ${m.note}` : ''} · {formatDateTime(m.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`text-sm font-bold tabular-nums shrink-0 ${
                              m.quantityDelta < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                            }`}
                          >
                            {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {([
            { id: 'home', label: 'Home', icon: Home },
            { id: 'billing', label: 'Billing', icon: FilePlus2 },
            { id: 'inventory', label: 'Stock', icon: Package },
            { id: 'history', label: 'Bills', icon: ReceiptText },
            { id: 'more', label: 'More', icon: LayoutGrid },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.id, null)}
                className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#2563EB]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Continuous Camera Barcode Scanner */}
      <BarcodeScannerModal
        open={scannerOpen}
        mode={scannerMode}
        onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan}
        onRegisterBarcode={(code) => {
          setPrefillBarcode(code);
          navigate('inventory');
        }}
      />

      {/* Invoice Preview / PDF / Share / Print / Payment Settlement */}
      <InvoiceModal
        invoice={selectedInvoice}
        settings={settings}
        isJustCreated={justCreatedInvoice}
        onClose={() => setSelectedInvoice(null)}
        onCreateNewBill={() => {
          setActiveBill(createEmptyDraft(settings));
          navigate('billing');
        }}
        onRecordPayment={handleRecordPayment}
        onDuplicateAsDraft={handleDuplicateAsDraft}
      />
    </div>
  );
}
