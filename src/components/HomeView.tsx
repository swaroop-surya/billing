import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FilePlus2,
  Package,
  ReceiptText,
  ScanBarcode,
  Search,
  Wrench,
} from 'lucide-react';
import type { DraftBill, Invoice, Product } from '../types';
import { formatDateTime, formatINR, isSameLocalDay } from '../lib/format';

interface HomeViewProps {
  shopName: string;
  invoices: Invoice[];
  products: Product[];
  drafts: DraftBill[];
  onCreateBill: () => void;
  onScanBarcode: () => void;
  onSearchProduct: () => void;
  onAddService: () => void;
  onViewHistory: () => void;
  onManageInventory: () => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onResumeDraft: (draft: DraftBill) => void;
  onOpenAlerts: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  shopName,
  invoices,
  products,
  drafts,
  onCreateBill,
  onScanBarcode,
  onSearchProduct,
  onAddService,
  onViewHistory,
  onManageInventory,
  onOpenInvoice,
  onResumeDraft,
  onOpenAlerts,
}) => {
  const todayInvoices = invoices.filter((inv) => isSameLocalDay(inv.invoiceDate));
  const todaySales = todayInvoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const todayProductSales = todayInvoices.reduce((acc, inv) => acc + inv.productSubtotal, 0);
  const todayServiceRevenue = todayInvoices.reduce((acc, inv) => acc + inv.serviceSubtotal, 0);
  const pendingAmount = invoices.reduce((acc, inv) => acc + Math.max(0, inv.balanceDue), 0);
  const pendingCount = invoices.filter((inv) => inv.balanceDue > 0).length;

  const activeProducts = products.filter((p) => !p.isArchived);
  const lowStockProducts = activeProducts.filter((p) => p.stock <= p.minStock);
  const outOfStockCount = activeProducts.filter((p) => p.stock <= 0).length;

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Hero Banner with dominant Create New Bill CTA */}
      <section className="relative overflow-hidden rounded-2xl bg-[#111827] text-white shadow-sm">
        <img
          src="/src/assets/images/workshop_hero_banner_1797741512850.jpg"
          alt="Modern automotive workshop bay"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#111827]/95 via-[#111827]/80 to-[#111827]/45" />
        <div className="relative p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="max-w-lg">
            <p className="text-xs font-medium text-orange-300 tracking-wide">Workshop Dashboard</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              {shopName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Scan spare parts, add services, and share PDF invoices in seconds.
            </p>
          </div>
          <button
            onClick={onCreateBill}
            className="min-h-[54px] px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 active:scale-[0.98] text-white text-base font-bold inline-flex items-center justify-center gap-2.5 shadow-lg shadow-blue-600/25 transition-all whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-5 h-5" />
            Create New Bill
          </button>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <button
          onClick={onScanBarcode}
          className="min-h-[60px] p-3.5 rounded-2xl bg-[#F97316] hover:bg-orange-600 active:scale-[0.98] text-white flex items-center gap-3 transition-all shadow-sm col-span-2 sm:col-span-1"
        >
          <ScanBarcode className="w-6 h-6 shrink-0" />
          <div className="text-left min-w-0">
            <div className="text-sm font-bold truncate">Scan Barcode</div>
            <div className="text-[11px] text-orange-100 truncate">Fast camera add</div>
          </div>
        </button>

        <button
          onClick={onSearchProduct}
          className="min-h-[60px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center gap-3 transition-colors"
        >
          <Search className="w-5 h-5 text-[#2563EB] shrink-0" />
          <span className="text-sm font-semibold text-left truncate">Search Product</span>
        </button>

        <button
          onClick={onAddService}
          className="min-h-[60px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center gap-3 transition-colors"
        >
          <Wrench className="w-5 h-5 text-[#2563EB] shrink-0" />
          <span className="text-sm font-semibold text-left truncate">Add Service</span>
        </button>

        <button
          onClick={onViewHistory}
          className="min-h-[60px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center gap-3 transition-colors"
        >
          <ReceiptText className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0" />
          <span className="text-sm font-semibold text-left truncate">View Bills</span>
        </button>

        <button
          onClick={onManageInventory}
          className="min-h-[60px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center gap-3 transition-colors"
        >
          <Package className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0" />
          <span className="text-sm font-semibold text-left truncate">Manage Stock</span>
        </button>
      </section>

      {/* KPI Metrics Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Sales</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatINR(todaySales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {todayInvoices.length} {todayInvoices.length === 1 ? 'bill' : 'bills'} today
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Product Sales (Today)</p>
          <p className="mt-1 text-2xl font-bold text-[#2563EB] tabular-nums">
            {formatINR(todayProductSales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Spare parts &amp; oil</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Service Revenue (Today)</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">
            {formatINR(todayServiceRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Labour &amp; maintenance</p>
        </div>

        <button
          onClick={onViewHistory}
          className="text-left bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Payments</p>
          <p className={`mt-1 text-2xl font-bold tabular-nums ${pendingAmount > 0 ? 'text-[#DC2626]' : 'text-slate-900 dark:text-white'}`}>
            {formatINR(pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {pendingCount} unpaid {pendingCount === 1 ? 'invoice' : 'invoices'}
          </p>
        </button>

        <button
          onClick={onOpenAlerts}
          className="text-left bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Low-Stock Alerts</p>
          <p className={`mt-1 text-2xl font-bold tabular-nums ${lowStockProducts.length > 0 ? 'text-[#F97316]' : 'text-slate-900 dark:text-white'}`}>
            {lowStockProducts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {outOfStockCount} out of stock
          </p>
        </button>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Bills</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {todayInvoices.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {invoices.length} total recorded
          </p>
        </div>
      </section>

      {/* Held Draft Bills */}
      {drafts.length > 0 && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F97316]" /> Held Bills ({drafts.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {drafts.map((d) => (
              <button
                key={d.id}
                onClick={() => onResumeDraft(d)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {d.items.length} items · Saved {formatDateTime(d.savedAt)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#2563EB] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  Resume <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Split Lower Row: Recent Invoices + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Invoices</h2>
            <button
              onClick={onViewHistory}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              View All
            </button>
          </div>
          {recentInvoices.length === 0 ? (
            <div className="p-8 text-center">
              <ReceiptText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No invoices created yet.</p>
              <button
                onClick={onCreateBill}
                className="mt-3 min-h-[40px] px-4 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
              >
                Create First Bill
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentInvoices.map((inv) => (
                <button
                  key={inv.id}
                  onClick={() => onOpenInvoice(inv)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                        {inv.invoiceNumber}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      <span className="text-sm text-slate-700 dark:text-slate-300 truncate">
                        {inv.customerName || 'Walk-in'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {inv.vehicleReg ? `${inv.vehicleReg} · ` : ''}
                      {formatDateTime(inv.invoiceDate)} · {inv.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatINR(inv.grandTotal)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        inv.paymentStatus === 'Paid'
                          ? 'text-[#16A34A]'
                          : inv.paymentStatus === 'Partially Paid'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#DC2626]'
                      }`}
                    >
                      {inv.paymentStatus}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#F97316]" /> Low Stock
            </h2>
            <button
              onClick={onManageInventory}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              Inventory
            </button>
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              All products are above minimum stock levels.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {lowStockProducts.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  onClick={onManageInventory}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {p.category} · Min {p.minStock}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      p.stock <= 0 ? 'text-[#DC2626]' : 'text-[#F97316]'
                    }`}
                  >
                    {p.stock <= 0 ? 'Out' : `${p.stock} left`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
