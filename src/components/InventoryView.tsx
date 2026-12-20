import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Download,
  Edit3,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, type Product } from '../types';
import {
  exportProductsToCsv,
  formatINR,
  generateId,
  generateSku,
  parseCsvLine,
} from '../lib/format';

interface InventoryViewProps {
  products: Product[];
  prefillBarcode?: string | null;
  onClearPrefillBarcode?: () => void;
  onSaveProduct: (product: Product, isNew: boolean, addToBillAfter?: boolean) => void;
  onDeleteProduct: (id: string) => void;
  onAdjustStock: (productId: string, delta: number, note: string) => void;
  onBulkImport: (imported: Product[]) => number;
  onOpenScannerLookup: () => void;
}

type StockFilter = 'all' | 'low' | 'out' | 'fav' | 'archived';

export const InventoryView: React.FC<InventoryViewProps> = ({
  products,
  prefillBarcode,
  onClearPrefillBarcode,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onBulkImport,
  onOpenScannerLookup,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [catFilter, setCatFilter] = useState('All');
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [addToBillAfter, setAddToBillAfter] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [stockModal, setStockModal] = useState<Product | null>(null);
  const [stockDelta, setStockDelta] = useState('10');
  const [stockNote, setStockNote] = useState('Supplier restock');
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (prefillBarcode) {
      openNewProduct(prefillBarcode, true);
      onClearPrefillBarcode?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillBarcode]);

  const openNewProduct = (barcode = '', shouldAddToBill = false) => {
    setFormError('');
    setAddToBillAfter(shouldAddToBill);
    setIsNewModal(true);
    setEditing({
      id: generateId('prod'),
      name: '',
      barcode,
      sku: generateSku('Spare Parts', 'NEW'),
      category: 'Spare Parts',
      brand: '',
      purchasePrice: 0,
      sellingPrice: 0,
      stock: shouldAddToBill ? 5 : 0,
      minStock: 5,
      hsnCode: '',
      gstRate: 18,
      isFavorite: false,
      isArchived: false,
      updatedAt: new Date().toISOString(),
    });
  };

  const openEditProduct = (p: Product) => {
    setFormError('');
    setAddToBillAfter(false);
    setIsNewModal(false);
    setEditing({ ...p });
  };

  const activeProducts = useMemo(() => products.filter((p) => !p.isArchived), [products]);
  const lowCount = useMemo(() => activeProducts.filter((p) => p.stock > 0 && p.stock <= p.minStock).length, [activeProducts]);
  const outCount = useMemo(() => activeProducts.filter((p) => p.stock <= 0).length, [activeProducts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (filter === 'archived') return p.isArchived;
        if (p.isArchived) return false;
        if (filter === 'low') return p.stock <= p.minStock;
        if (filter === 'out') return p.stock <= 0;
        if (filter === 'fav') return p.isFavorite;
        return true;
      })
      .filter((p) => catFilter === 'All' || p.category === catFilter)
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, query, filter, catFilter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      setFormError('Product name is required.');
      return;
    }
    const cleanBarcode = editing.barcode.trim();
    if (cleanBarcode) {
      const dup = products.find((p) => p.id !== editing.id && p.barcode.trim() === cleanBarcode);
      if (dup) {
        setFormError(`Barcode "${cleanBarcode}" is already assigned to "${dup.name}".`);
        return;
      }
    }
    const finalSku = editing.sku.trim() || generateSku(editing.category, name);
    onSaveProduct(
      {
        ...editing,
        name,
        barcode: cleanBarcode,
        sku: finalSku,
        purchasePrice: Math.max(0, Number(editing.purchasePrice) || 0),
        sellingPrice: Math.max(0, Number(editing.sellingPrice) || 0),
        stock: Math.max(0, Number(editing.stock) || 0),
        minStock: Math.max(0, Number(editing.minStock) || 0),
        gstRate: Math.max(0, Math.min(100, Number(editing.gstRate) || 0)),
        updatedAt: new Date().toISOString(),
      },
      isNewModal,
      addToBillAfter,
    );
    setToast(isNewModal ? `Added "${name}" to inventory.` : `Updated "${name}".`);
    setEditing(null);
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setToast('CSV file is empty or missing header row.');
        return;
      }
      const imported: Product[] = [];
      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i]);
        const name = cols[0]?.trim();
        if (!name) continue;
        const category = cols[3]?.trim() || 'Other';
        imported.push({
          id: generateId('prod'),
          name,
          barcode: cols[1]?.trim() || '',
          sku: cols[2]?.trim() || generateSku(category, name),
          category,
          brand: cols[4]?.trim() || '',
          purchasePrice: Math.max(0, Number(cols[5]) || 0),
          sellingPrice: Math.max(0, Number(cols[6]) || 0),
          stock: Math.max(0, Number(cols[7]) || 0),
          minStock: Math.max(0, Number(cols[8]) || 5),
          hsnCode: cols[9]?.trim() || '',
          gstRate: Math.max(0, Number(cols[10]) || 18),
          isFavorite: (cols[11] || '').toLowerCase() === 'yes',
          isArchived: false,
          updatedAt: new Date().toISOString(),
        });
      }
      const count = onBulkImport(imported);
      setToast(`Imported ${count} new product(s) from CSV (duplicates skipped).`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Inventory</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {activeProducts.length} active · {lowCount} low stock · {outCount} out of stock
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenScannerLookup}
            className="min-h-[42px] px-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ScanBarcode className="w-4 h-4" /> Scan
          </button>
          <button
            onClick={() => openNewProduct()}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#16A34A]/15 text-[#15803D] dark:text-green-300 text-xs font-semibold flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & CSV Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, brand, category, SKU, barcode..."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="All">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".csv" onChange={handleCsvFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" /> Import CSV
          </button>
          <button
            onClick={() => exportProductsToCsv(activeProducts)}
            className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filter Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {([
          { id: 'all', label: `All (${activeProducts.length})` },
          { id: 'low', label: `Low Stock (${lowCount + outCount})` },
          { id: 'out', label: `Out of Stock (${outCount})` },
          { id: 'fav', label: 'Favorites' },
          { id: 'archived', label: 'Archived' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              filter === tab.id
                ? 'bg-[#111827] dark:bg-[#2563EB] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Product List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No products match this view.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((p) => {
              const isOut = p.stock <= 0;
              const isLow = p.stock > 0 && p.stock <= p.minStock;
              return (
                <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.name}</span>
                      {p.isFavorite && <Star className="w-3.5 h-3.5 text-[#F97316] fill-[#F97316] shrink-0" />}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {p.category}
                      {p.brand ? ` · ${p.brand}` : ''} · <span className="font-mono">{p.sku}</span>
                      {p.barcode ? ` · ${p.barcode}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Cost: {formatINR(p.purchasePrice)} · Sell: <strong>{formatINR(p.sellingPrice)}</strong>
                      {isOut ? (
                        <span className="ml-2 text-[#DC2626] font-bold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Out of Stock
                        </span>
                      ) : isLow ? (
                        <span className="ml-2 text-[#F97316] font-bold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Low ({p.stock})
                        </span>
                      ) : (
                        <span className="ml-2 text-[#16A34A] font-semibold">Stock: {p.stock}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setStockModal(p);
                        setStockDelta('10');
                        setStockNote('Restock');
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      ± Stock
                    </button>
                    <button
                      onClick={() => openEditProduct(p)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        onSaveProduct({ ...p, isArchived: !p.isArchived, updatedAt: new Date().toISOString() }, false)
                      }
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title={p.isArchived ? 'Restore product' : 'Archive product'}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(p)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-red-200 dark:border-red-900/50 text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold">
                {isNewModal ? (addToBillAfter ? 'Register Product & Add to Bill' : 'Add Product') : 'Edit Product'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-semibold text-[#DC2626]">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Product Name *</label>
                <input
                  required
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Castrol Power1 1L"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Barcode (Optional)</label>
                  <input
                    type="text"
                    value={editing.barcode}
                    onChange={(e) => setEditing({ ...editing, barcode: e.target.value })}
                    placeholder="EAN / UPC / Code128"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">SKU (Auto)</label>
                  <input
                    type="text"
                    value={editing.sku}
                    onChange={(e) => setEditing({ ...editing, sku: e.target.value.toUpperCase() })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
                  <select
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Brand</label>
                  <input
                    type="text"
                    value={editing.brand}
                    onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                    placeholder="e.g. Motul, Bosch"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Purchase Price (₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={editing.purchasePrice}
                    onChange={(e) => setEditing({ ...editing, purchasePrice: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Selling Price (₹) *</label>
                  <input
                    required
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={editing.sellingPrice}
                    onChange={(e) => setEditing({ ...editing, sellingPrice: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={editing.stock}
                    onChange={(e) => setEditing({ ...editing, stock: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Min Stock Alert</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={editing.minStock}
                    onChange={(e) => setEditing({ ...editing, minStock: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">HSN Code (Optional)</label>
                  <input
                    type="text"
                    value={editing.hsnCode || ''}
                    onChange={(e) => setEditing({ ...editing, hsnCode: e.target.value })}
                    placeholder="e.g. 2710"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">GST % (Optional)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editing.gstRate ?? 0}
                    onChange={(e) => setEditing({ ...editing, gstRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editing.isFavorite}
                  onChange={(e) => setEditing({ ...editing, isFavorite: e.target.checked })}
                  className="w-4 h-4 accent-[#F97316]"
                />
                Pin as Popular Part on Billing screen
              </label>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 pb-safe flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-bold"
              >
                {addToBillAfter ? 'Save & Add to Bill' : isNewModal ? 'Add Product' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {stockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const delta = Number(stockDelta);
              if (!Number.isFinite(delta) || delta === 0) return;
              onAdjustStock(stockModal.id, delta, stockNote);
              setToast(`Adjusted ${stockModal.name} stock by ${delta > 0 ? `+${delta}` : delta}.`);
              setStockModal(null);
            }}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Update Stock: {stockModal.name}</h3>
            <p className="text-xs text-slate-500">Current stock: {stockModal.stock}</p>
            <input
              type="number"
              value={stockDelta}
              onChange={(e) => setStockDelta(e.target.value)}
              placeholder="+10 to add, -2 to deduct"
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-bold tabular-nums text-center"
            />
            <div className="flex gap-2 justify-center">
              {[5, 10, 20, -1].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStockDelta(String(n))}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                >
                  {n > 0 ? `+${n}` : n}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={stockNote}
              onChange={(e) => setStockNote(e.target.value)}
              placeholder="Reason (e.g. Purchase batch)"
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStockModal(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] text-white text-sm font-bold"
              >
                Update
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete product?</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Remove <strong>{deleteTarget.name}</strong> permanently? Past invoices will keep their saved price snapshots.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#DC2626] text-white text-sm font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
