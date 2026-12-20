import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Minus,
  Package,
  PauseCircle,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  Undo2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  VEHICLE_TYPES,
  type CartItem,
  type Customer,
  type DiscountType,
  type DraftBill,
  type PaymentMethod,
  type Product,
  type ServiceItem,
  type ShopSettings,
} from '../types';
import { calculateBillingTotals, formatINR, generateId, generateInvoiceNumber } from '../lib/format';

interface BillingViewProps {
  settings: ShopSettings;
  products: Product[];
  services: ServiceItem[];
  customers: Customer[];
  drafts: DraftBill[];
  recentItemIds: string[];
  billState: DraftBill;
  initialPicker?: 'product' | 'service' | 'custom' | null;
  onClearInitialPicker?: () => void;
  onUpdateBill: (patch: Partial<DraftBill>) => void;
  onAddProduct: (product: Product) => void;
  onAddService: (service: ServiceItem) => void;
  onAddCustomItem: (item: { itemType: 'product' | 'service'; name: string; unitPrice: number; qty: number }) => void;
  onUpdateCartItem: (lineId: string, patch: Partial<CartItem>) => void;
  onRemoveCartItem: (lineId: string) => void;
  onUndoRemove: () => void;
  canUndo: boolean;
  onUpdateInventoryPrice: (productId: string, newPrice: number) => void;
  onOpenScanner: () => void;
  onHoldBill: () => void;
  onResumeDraft: (draft: DraftBill) => void;
  onDeleteDraft: (id: string) => void;
  onClearBill: () => void;
  onFinalizeBill: (payload: { paymentMethod: PaymentMethod; amountPaid: number; note: string }) => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  settings,
  products,
  services,
  customers,
  drafts,
  recentItemIds,
  billState,
  initialPicker,
  onClearInitialPicker,
  onUpdateBill,
  onAddProduct,
  onAddService,
  onAddCustomItem,
  onUpdateCartItem,
  onRemoveCartItem,
  onUndoRemove,
  canUndo,
  onUpdateInventoryPrice,
  onOpenScanner,
  onHoldBill,
  onResumeDraft,
  onDeleteDraft,
  onClearBill,
  onFinalizeBill,
}) => {
  const [customerExpanded, setCustomerExpanded] = useState(
    Boolean(billState.customerName || billState.vehicleReg || billState.customerPhone),
  );
  const [pickerModal, setPickerModal] = useState<'product' | 'service' | 'custom' | 'drafts' | null>(initialPicker || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentNote, setPaymentNote] = useState('');
  const [customType, setCustomType] = useState<'product' | 'service'>('service');
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [priceSyncNotice, setPriceSyncNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialPicker) {
      setPickerModal(initialPicker);
      onClearInitialPicker?.();
    }
  }, [initialPicker, onClearInitialPicker]);

  const invoiceNumber = generateInvoiceNumber(settings.invoicePrefix, settings.nextInvoiceSeq);

  const totals = useMemo(
    () =>
      calculateBillingTotals(
        billState.items,
        billState.additionalCharges,
        billState.discountType,
        billState.discountValue,
        billState.taxEnabled,
        billState.taxRate,
        billState.roundEnabled,
      ),
    [billState],
  );

  const activeProducts = useMemo(() => products.filter((p) => !p.isArchived), [products]);
  const activeServices = useMemo(() => services.filter((s) => !s.isArchived), [services]);

  const favoriteProducts = useMemo(() => activeProducts.filter((p) => p.isFavorite).slice(0, 6), [activeProducts]);
  const favoriteServices = useMemo(() => activeServices.filter((s) => s.isFavorite).slice(0, 6), [activeServices]);

  const recentItems = useMemo(() => {
    const out: Array<{ kind: 'product'; data: Product } | { kind: 'service'; data: ServiceItem }> = [];
    for (const id of recentItemIds) {
      const p = activeProducts.find((x) => x.id === id);
      if (p) {
        out.push({ kind: 'product', data: p });
        continue;
      }
      const s = activeServices.find((x) => x.id === id);
      if (s) out.push({ kind: 'service', data: s });
    }
    return out.slice(0, 6);
  }, [recentItemIds, activeProducts, activeServices]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeProducts;
    return activeProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q),
    );
  }, [activeProducts, searchQuery]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeServices;
    return activeServices.filter(
      (s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.description.toLowerCase().includes(q),
    );
  }, [activeServices, searchQuery]);

  // Suggest existing customer when entering vehicle reg or phone
  const suggestedMatches = useMemo(() => {
    const regQ = billState.vehicleReg.trim().toUpperCase();
    const phoneQ = billState.customerPhone.trim();
    if (regQ.length < 3 && phoneQ.length < 4) return [];
    return customers.filter(
      (c) =>
        (regQ.length >= 3 && c.vehicles.some((v) => v.regNumber.toUpperCase().includes(regQ))) ||
        (phoneQ.length >= 4 && c.phone.includes(phoneQ)),
    );
  }, [customers, billState.vehicleReg, billState.customerPhone]);

  const applyCustomerSuggestion = (c: Customer) => {
    const matchedVeh =
      c.vehicles.find((v) => billState.vehicleReg && v.regNumber.toUpperCase().includes(billState.vehicleReg.toUpperCase())) ||
      c.vehicles[0];
    onUpdateBill({
      customerName: c.name,
      customerPhone: c.phone,
      vehicleReg: matchedVeh?.regNumber || billState.vehicleReg,
      vehicleType: matchedVeh?.type || billState.vehicleType,
      vehicleModel: matchedVeh?.model || billState.vehicleModel,
    });
  };

  const openCheckout = () => {
    if (billState.items.length === 0) return;
    onUpdateBill({
      amountReceived: billState.paymentMethod === 'Credit / Pending' ? '0' : String(totals.grandTotal),
    });
    setCheckoutOpen(true);
  };

  const parsedReceived = Number(billState.amountReceived);
  const effectivePaid = Number.isFinite(parsedReceived) ? Math.max(0, Math.min(totals.grandTotal, parsedReceived)) : 0;
  const remainingBalance = Math.max(0, Math.round((totals.grandTotal - effectivePaid) * 100) / 100);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const price = Number(customPrice);
    const qty = Math.max(1, Number(customQty) || 1);
    if (!name || !Number.isFinite(price) || price < 0) return;
    onAddCustomItem({ itemType: customType, name, unitPrice: price, qty });
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setPickerModal(null);
  };

  return (
    <div className="space-y-4 pb-28 lg:pb-6">
      {/* Billing Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">New Bill</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {invoiceNumber} · Optional customer details for quick cash billing
          </p>
        </div>
        <div className="flex items-center gap-2">
          {drafts.length > 0 && (
            <button
              onClick={() => setPickerModal('drafts')}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Clock className="w-4 h-4 text-[#F97316]" /> Drafts ({drafts.length})
            </button>
          )}
          {billState.items.length > 0 && (
            <>
              <button
                onClick={onHoldBill}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <PauseCircle className="w-4 h-4 text-[#2563EB]" /> Hold
              </button>
              <button
                onClick={onClearBill}
                className="min-h-[40px] px-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 text-xs font-semibold text-[#DC2626] whitespace-nowrap"
              >
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* Primary One-Tap Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          onClick={onOpenScanner}
          className="min-h-[52px] px-3 rounded-xl bg-[#F97316] hover:bg-orange-600 active:scale-[0.98] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <ScanBarcode className="w-5 h-5 shrink-0" />
          Scan Barcode
        </button>
        <button
          onClick={() => {
            setSearchQuery('');
            setPickerModal('product');
          }}
          className="min-h-[52px] px-3 rounded-xl bg-[#2563EB] hover:bg-blue-700 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <Search className="w-4 h-4 shrink-0" />
          Search Products
        </button>
        <button
          onClick={() => {
            setSearchQuery('');
            setPickerModal('service');
          }}
          className="min-h-[52px] px-3 rounded-xl bg-[#111827] hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Wrench className="w-4 h-4 shrink-0" />
          Add Service
        </button>
        <button
          onClick={() => setPickerModal('custom')}
          className="min-h-[52px] px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4 shrink-0 text-[#2563EB]" />
          Custom Item
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Customer & Vehicle Collapsible */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              onClick={() => setCustomerExpanded((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left min-h-[52px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <User className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {billState.customerName || billState.vehicleReg
                    ? `${billState.customerName || 'Walk-in'}${billState.vehicleReg ? ` · ${billState.vehicleReg}` : ''}`
                    : 'Customer & Vehicle Details (Optional)'}
                </span>
              </div>
              {customerExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {customerExpanded && (
              <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Vehicle Reg Number
                    </label>
                    <input
                      type="text"
                      value={billState.vehicleReg}
                      onChange={(e) => onUpdateBill({ vehicleReg: e.target.value.toUpperCase() })}
                      placeholder="e.g. MH12PQ4821"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={billState.customerPhone}
                      onChange={(e) => onUpdateBill({ customerPhone: e.target.value })}
                      placeholder="98XXXXXXXX"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={billState.customerName}
                      onChange={(e) => onUpdateBill({ customerName: e.target.value })}
                      placeholder="Walk-in customer"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Vehicle Type
                    </label>
                    <select
                      value={billState.vehicleType}
                      onChange={(e) => onUpdateBill({ vehicleType: e.target.value })}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      {VEHICLE_TYPES.map((vt) => (
                        <option key={vt} value={vt}>
                          {vt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Vehicle Model
                    </label>
                    <input
                      type="text"
                      value={billState.vehicleModel}
                      onChange={(e) => onUpdateBill({ vehicleModel: e.target.value })}
                      placeholder="e.g. Honda Activa 6G"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Optional Notes
                    </label>
                    <input
                      type="text"
                      value={billState.notes}
                      onChange={(e) => onUpdateBill({ notes: e.target.value })}
                      placeholder="Mechanic remarks, next service km..."
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>

                {suggestedMatches.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#2563EB]">Existing customer match — tap to fill:</p>
                    <div className="flex flex-wrap gap-2">
                      {suggestedMatches.slice(0, 3).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => applyCustomerSuggestion(c)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-[#2563EB] dark:text-blue-300 text-left"
                        >
                          {c.name} · {c.vehicles[0]?.regNumber || c.phone}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Undo Bar */}
          {canUndo && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#111827] text-white text-xs">
              <span>Item removed from bill</span>
              <button
                onClick={onUndoRemove}
                className="font-bold text-[#F97316] inline-flex items-center gap-1 min-h-[32px] px-2"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
            </div>
          )}

          {priceSyncNotice && (
            <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-[#16A34A]/15 text-[#15803D] dark:text-green-300 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" /> {priceSyncNotice}
              </span>
              <button onClick={() => setPriceSyncNotice(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Billing Cart */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Bill Items ({billState.items.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Prices editable per bill
              </span>
            </div>

            {billState.items.length === 0 ? (
              <div className="p-8 text-center">
                <ScanBarcode className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="mt-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300">Cart is empty</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Scan a barcode, search products, or tap a quick service below.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card Layout */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
                  {billState.items.map((item) => {
                    const priceChanged = item.refId && item.itemType === 'product' && item.unitPrice !== item.originalPrice;
                    return (
                      <div key={item.lineId} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {item.itemType === 'product' ? 'Product' : 'Service'}
                              {item.barcode ? ` · ${item.barcode}` : ''}
                              {item.isCustom ? ' · Custom' : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => onRemoveCartItem(item.lineId)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                            <button
                              onClick={() =>
                                onUpdateCartItem(item.lineId, { qty: Math.max(1, item.qty - 1) })
                              }
                              className="min-h-[42px] min-w-[40px] flex items-center justify-center text-slate-700 dark:text-slate-200"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              value={item.qty}
                              onChange={(e) =>
                                onUpdateCartItem(item.lineId, { qty: Math.max(1, Number(e.target.value) || 1) })
                              }
                              className="w-11 text-center text-sm font-bold bg-transparent text-slate-900 dark:text-white tabular-nums focus:outline-none"
                            />
                            <button
                              onClick={() => onUpdateCartItem(item.lineId, { qty: item.qty + 1 })}
                              className="min-h-[42px] min-w-[40px] flex items-center justify-center text-slate-700 dark:text-slate-200"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-500">₹</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              value={item.unitPrice}
                              onChange={(e) =>
                                onUpdateCartItem(item.lineId, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="w-20 min-h-[42px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-sm font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                            />
                          </div>

                          <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums text-right min-w-[72px]">
                            {formatINR(item.qty * item.unitPrice)}
                          </p>
                        </div>

                        {priceChanged && item.refId && (
                          <button
                            onClick={() => {
                              onUpdateInventoryPrice(item.refId!, item.unitPrice);
                              onUpdateCartItem(item.lineId, { originalPrice: item.unitPrice });
                              setPriceSyncNotice(`Updated ${item.name} inventory price to ${formatINR(item.unitPrice)}`);
                            }}
                            className="text-xs font-semibold text-[#2563EB] hover:underline"
                          >
                            Update default inventory price to {formatINR(item.unitPrice)}?
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Structured Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4">Item</th>
                        <th className="py-2.5 px-3 text-center">Type</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Price (₹)</th>
                        <th className="py-2.5 px-4 text-right">Total</th>
                        <th className="py-2.5 px-3 w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {billState.items.map((item) => {
                        const priceChanged = item.refId && item.itemType === 'product' && item.unitPrice !== item.originalPrice;
                        return (
                          <tr key={item.lineId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-4">
                              <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.name}</div>
                              {priceChanged && item.refId && (
                                <button
                                  onClick={() => {
                                    onUpdateInventoryPrice(item.refId!, item.unitPrice);
                                    onUpdateCartItem(item.lineId, { originalPrice: item.unitPrice });
                                    setPriceSyncNotice(`Updated ${item.name} default price to ${formatINR(item.unitPrice)}`);
                                  }}
                                  className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                                >
                                  Save {formatINR(item.unitPrice)} as inventory price
                                </button>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
                              {item.itemType === 'product' ? 'Product' : 'Service'}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="inline-flex items-center mx-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                                <button
                                  onClick={() => onUpdateCartItem(item.lineId, { qty: Math.max(1, item.qty - 1) })}
                                  className="h-8 w-8 flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-l-lg"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  value={item.qty}
                                  onChange={(e) => onUpdateCartItem(item.lineId, { qty: Math.max(1, Number(e.target.value) || 1) })}
                                  className="w-10 text-center text-sm font-bold bg-transparent tabular-nums focus:outline-none"
                                />
                                <button
                                  onClick={() => onUpdateCartItem(item.lineId, { qty: item.qty + 1 })}
                                  className="h-8 w-8 flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-r-lg"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                value={item.unitPrice}
                                onChange={(e) => onUpdateCartItem(item.lineId, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                                className="w-24 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                              />
                            </td>
                            <td className="py-2.5 px-4 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                              {formatINR(item.qty * item.unitPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                onClick={() => onRemoveCartItem(item.lineId)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* One-Tap Favorites & Recently Used */}
          <section className="space-y-3">
            {favoriteServices.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-[#F97316]" /> Quick Services
                </h3>
                <div className="flex flex-wrap gap-2">
                  {favoriteServices.map((srv) => (
                    <button
                      key={srv.id}
                      onClick={() => onAddService(srv)}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{srv.name}</span>
                      <span className="text-[#2563EB] font-bold tabular-nums">{formatINR(srv.defaultPrice)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {favoriteProducts.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#2563EB]" /> Popular Parts
                </h3>
                <div className="flex flex-wrap gap-2">
                  {favoriteProducts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onAddProduct(p)}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-orange-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{p.name}</span>
                      <span className="text-[#F97316] font-bold tabular-nums">{formatINR(p.sellingPrice)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recentItems.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Recently Used</h3>
                <div className="flex flex-wrap gap-2">
                  {recentItems.map((entry) => (
                    <button
                      key={`${entry.kind}_${entry.data.id}`}
                      onClick={() => (entry.kind === 'product' ? onAddProduct(entry.data) : onAddService(entry.data))}
                      className="min-h-[38px] px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300/70 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3 h-3" />
                      {entry.data.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Summary Column (Desktop Sticky) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Bill Summary</h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Product Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.productSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Service Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.serviceSubtotal)}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Additional Charges (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={billState.additionalCharges || ''}
                  placeholder="0"
                  onChange={(e) => onUpdateBill({ additionalCharges: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-24 min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Discount</span>
                  <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                    {(['fixed', 'percent'] as DiscountType[]).map((dt) => (
                      <button
                        key={dt}
                        type="button"
                        onClick={() => onUpdateBill({ discountType: dt })}
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${
                          billState.discountType === dt
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        {dt === 'fixed' ? '₹' : '%'}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={billState.discountValue || ''}
                  placeholder="0"
                  onChange={(e) => onUpdateBill({ discountValue: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-24 min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billState.taxEnabled}
                    onChange={(e) => onUpdateBill({ taxEnabled: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#2563EB]"
                  />
                  Apply GST / Tax
                </label>
                {billState.taxEnabled && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={billState.taxRate}
                      onChange={(e) => onUpdateBill({ taxRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      className="w-16 min-h-[36px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-xs tabular-nums"
                    />
                    <span className="text-xs text-slate-500">%</span>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={billState.roundEnabled}
                  onChange={(e) => onUpdateBill({ roundEnabled: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#2563EB]"
                />
                Round off grand total
              </label>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-xs text-[#16A34A] font-semibold">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(totals.discountAmount)}</span>
                </div>
              )}
              {billState.taxEnabled && totals.taxAmount > 0 && (
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>Tax ({billState.taxRate}%)</span>
                  <span className="tabular-nums">{formatINR(totals.taxAmount, true)}</span>
                </div>
              )}
              {Math.abs(totals.roundOff) > 0.001 && (
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Round Off</span>
                  <span className="tabular-nums">
                    {totals.roundOff >= 0 ? '+' : ''}
                    {totals.roundOff.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-base font-bold text-slate-900 dark:text-white">Grand Total</span>
                <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatINR(totals.grandTotal)}
                </span>
              </div>
            </div>

            <button
              onClick={openCheckout}
              disabled={billState.items.length === 0}
              className="hidden lg:flex w-full min-h-[52px] rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-45 disabled:pointer-events-none text-white text-base font-bold items-center justify-center gap-2 shadow-sm transition-colors"
            >
              Proceed to Payment
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Total & Checkout */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 px-3 py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {billState.items.length} {billState.items.length === 1 ? 'item' : 'items'}
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
              {formatINR(totals.grandTotal)}
            </p>
          </div>
          <button
            onClick={openCheckout}
            disabled={billState.items.length === 0}
            className="min-h-[48px] px-6 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-bold whitespace-nowrap shadow-sm"
          >
            Checkout
          </button>
        </div>
      </div>

      {/* Product / Service / Custom / Drafts Picker Modal */}
      {pickerModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold">
                {pickerModal === 'product'
                  ? 'Add Products'
                  : pickerModal === 'service'
                  ? 'Add Services'
                  : pickerModal === 'custom'
                  ? 'Add Custom Item'
                  : 'Resume Held Draft'}
              </h2>
              <button
                onClick={() => setPickerModal(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(pickerModal === 'product' || pickerModal === 'service') && (
              <>
                <div className="p-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      autoFocus
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        pickerModal === 'product'
                          ? 'Search name, brand, category, SKU, barcode...'
                          : 'Search service name or category...'
                      }
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pb-safe">
                  {pickerModal === 'product'
                    ? filteredProducts.map((p) => {
                        const inCart = billState.items.find((i) => i.refId === p.id && i.itemType === 'product');
                        return (
                          <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.name}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {p.brand ? `${p.brand} · ` : ''}
                                {p.category} ·{' '}
                                <span className={p.stock <= 0 ? 'text-[#DC2626] font-semibold' : p.stock <= p.minStock ? 'text-[#F97316] font-semibold' : ''}>
                                  Stock: {p.stock}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-bold tabular-nums">{formatINR(p.sellingPrice)}</span>
                              <button
                                onClick={() => onAddProduct(p)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
                              >
                                {inCart ? `Add (${inCart.qty})` : 'Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    : filteredServices.map((s) => {
                        const inCart = billState.items.find((i) => i.refId === s.id && i.itemType === 'service');
                        return (
                          <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{s.name}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {s.category}
                                {s.description ? ` · ${s.description}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-bold tabular-nums">{formatINR(s.defaultPrice)}</span>
                              <button
                                onClick={() => onAddService(s)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#111827] dark:bg-[#2563EB] hover:opacity-90 text-white text-xs font-bold whitespace-nowrap"
                              >
                                {inCart ? `Add (${inCart.qty})` : 'Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })}

                  {pickerModal === 'product' && filteredProducts.length === 0 && (
                    <div className="p-8 text-center text-sm text-slate-500">No matching products found.</div>
                  )}
                  {pickerModal === 'service' && filteredServices.length === 0 && (
                    <div className="p-8 text-center text-sm text-slate-500">No matching services found.</div>
                  )}
                </div>
                <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pb-safe">
                  <button
                    onClick={() => setPickerModal(null)}
                    className="w-full min-h-[44px] rounded-xl bg-[#111827] dark:bg-slate-700 text-white text-sm font-semibold"
                  >
                    Done ({billState.items.length} items in bill)
                  </button>
                </div>
              </>
            )}

            {pickerModal === 'custom' && (
              <form onSubmit={handleCustomSubmit} className="p-4 space-y-3.5 pb-safe">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(['service', 'product'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCustomType(t)}
                      className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                        customType === t ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      {t === 'service' ? 'Custom Service' : 'Custom Product'}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Description *</label>
                  <input
                    required
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={customType === 'service' ? 'e.g. Welding Work' : 'e.g. Misc Fastener Set'}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Unit Price (₹) *</label>
                    <input
                      required
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Quantity</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={customQty}
                      onChange={(e) => setCustomQty(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-bold"
                >
                  Add to Bill
                </button>
              </form>
            )}

            {pickerModal === 'drafts' && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto pb-safe">
                {drafts.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">No held drafts.</div>
                ) : (
                  drafts.map((d) => (
                    <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          onResumeDraft(d);
                          setPickerModal(null);
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-sm font-bold truncate">{d.label}</p>
                        <p className="text-xs text-slate-500">{d.items.length} items</p>
                      </button>
                      <button
                        onClick={() => onDeleteDraft(d.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout Payment Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Finalize &amp; Payment</h2>
                <p className="text-xs text-slate-500 font-mono">{invoiceNumber}</p>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 pb-safe">
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-4 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Grand Total</span>
                <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(totals.grandTotal)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() =>
                        onUpdateBill({
                          paymentMethod: pm,
                          amountReceived: pm === 'Credit / Pending' ? '0' : String(totals.grandTotal),
                        })
                      }
                      className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        billState.paymentMethod === pm
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Amount Received (₹)</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateBill({ amountReceived: String(totals.grandTotal) })}
                      className="text-xs font-semibold text-[#16A34A]"
                    >
                      Full
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBill({ amountReceived: String(Math.round(totals.grandTotal / 2)) })}
                      className="text-xs font-semibold text-[#2563EB]"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBill({ amountReceived: '0' })}
                      className="text-xs font-semibold text-[#DC2626]"
                    >
                      ₹0
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={totals.grandTotal}
                  value={billState.amountReceived}
                  onChange={(e) => onUpdateBill({ amountReceived: e.target.value })}
                  className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xl font-bold tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between text-sm px-1">
                <span className="text-slate-600 dark:text-slate-300">Remaining Balance</span>
                <span
                  className={`font-bold tabular-nums ${
                    remainingBalance > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {remainingBalance > 0 ? `${formatINR(remainingBalance)} Pending` : 'Fully Paid'}
                </span>
              </div>

              <input
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Optional payment note (UPI ref, cash memo...)"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />

              <button
                onClick={() => {
                  const note = paymentNote;
                  setPaymentNote('');
                  setCheckoutOpen(false);
                  onFinalizeBill({
                    paymentMethod: billState.paymentMethod,
                    amountPaid: effectivePaid,
                    note,
                  });
                }}
                className="w-full min-h-[52px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-base font-bold shadow-sm transition-colors"
              >
                Generate Invoice &amp; Deduct Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export function createEmptyDraft(settings: ShopSettings): DraftBill {
  return {
    id: generateId('draft'),
    label: 'Active Bill',
    savedAt: new Date().toISOString(),
    customerName: '',
    customerPhone: '',
    vehicleReg: '',
    vehicleType: 'Two-Wheeler (Bike)',
    vehicleModel: '',
    notes: '',
    items: [],
    additionalCharges: 0,
    discountType: 'fixed',
    discountValue: settings.defaultDiscount || 0,
    taxEnabled: settings.taxEnabled,
    taxRate: settings.defaultTaxRate || 18,
    roundEnabled: true,
    paymentMethod: 'Cash',
    amountReceived: '0',
  };
}
