import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FilePlus2,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import type { DraftBill, Invoice, Product } from '../types';
import { calculateBillingTotals, formatDateTime, formatINR } from '../lib/format';

interface HomeViewProps {
  shopName: string;
  invoices: Invoice[];
  products: Product[];
  activeBill: DraftBill;
  drafts: DraftBill[];
  onCreateBill: () => void;
  onContinueActiveBill: () => void;
  onDiscardActiveBill: () => void;
  onResumeDraft: (draft: DraftBill) => void;
  onDeleteDraft: (id: string) => void;
  onViewHistory: () => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onOpenAlerts: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  shopName,
  invoices,
  products,
  activeBill,
  drafts,
  onCreateBill,
  onContinueActiveBill,
  onDiscardActiveBill,
  onResumeDraft,
  onDeleteDraft,
  onViewHistory,
  onOpenInvoice,
  onOpenAlerts,
}) => {
  const hasUnfinishedBill =
    activeBill.items.length > 0 ||
    Boolean(activeBill.customerName.trim() || activeBill.customerPhone.trim() || activeBill.vehicleReg.trim());

  const activeTotals = hasUnfinishedBill
    ? calculateBillingTotals(
        activeBill.items,
        activeBill.additionalCharges,
        activeBill.discountType,
        activeBill.discountValue,
        activeBill.taxEnabled,
        activeBill.taxRate,
        activeBill.roundEnabled,
      )
    : null;

  const activeBillLabel =
    activeBill.vehicleReg.trim() ||
    activeBill.customerName.trim() ||
    (activeBill.items.length > 0
      ? `${activeBill.items.length} ${activeBill.items.length === 1 ? 'item' : 'items'} added`
      : 'Unfinished bill');

  const lowStockCount = products.filter((p) => !p.isArchived && p.stock <= p.minStock).length;

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Minimal Header */}
      <div className="pt-1">
        <h1
          className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {shopName}
        </h1>
      </div>

      {/* Primary Action: Create New Bill */}
      <button
        onClick={onCreateBill}
        className="w-full min-h-[68px] px-6 py-4 rounded-2xl bg-[#2563EB] hover:bg-blue-700 active:scale-[0.99] text-white text-lg font-bold inline-flex items-center justify-center gap-3 shadow-md shadow-blue-600/20 transition-all"
      >
        <FilePlus2 className="w-6 h-6 shrink-0" />
        Create New Bill
      </button>

      {/* Unfinished Current Bill (auto-saved even if user left halfway) */}
      {hasUnfinishedBill && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                Unfinished Bill
              </p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-white truncate">
                {activeBillLabel}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                {activeBill.items.length} {activeBill.items.length === 1 ? 'item' : 'items'}
                {activeTotals ? ` · ${formatINR(activeTotals.grandTotal)}` : ''}
              </p>
            </div>
            <button
              onClick={onDiscardActiveBill}
              title="Discard unfinished bill"
              aria-label="Discard unfinished bill"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-[#DC2626] hover:bg-white/70 dark:hover:bg-slate-900/50 transition-colors shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={onContinueActiveBill}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#111827] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            Continue Bill <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Saved / Paused Draft Bills */}
      {drafts.length > 0 && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F97316]" />
              Saved Drafts ({drafts.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {drafts.map((d) => {
              const dt = calculateBillingTotals(
                d.items,
                d.additionalCharges,
                d.discountType,
                d.discountValue,
                d.taxEnabled,
                d.taxRate,
                d.roundEnabled,
              );
              return (
                <div key={d.id} className="px-4 py-3 flex items-center gap-2">
                  <button
                    onClick={() => onResumeDraft(d)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.label}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {d.items.length} {d.items.length === 1 ? 'item' : 'items'} · {formatINR(dt.grandTotal)} · {formatDateTime(d.savedAt)}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#2563EB] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                      Continue <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <button
                    onClick={() => onDeleteDraft(d.id)}
                    aria-label="Delete draft"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#DC2626] shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Low Stock Notice only when needed */}
      {lowStockCount > 0 && (
        <button
          onClick={onOpenAlerts}
          className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F97316]" /> Low Stock Items
          </span>
          <span className="text-sm font-bold text-[#F97316] tabular-nums">{lowStockCount}</span>
        </button>
      )}

      {/* Recent Bills */}
      {recentInvoices.length > 0 && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-slate-500" /> Recent Bills
            </h2>
            <button
              onClick={onViewHistory}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentInvoices.map((inv) => (
              <button
                key={inv.id}
                onClick={() => onOpenInvoice(inv)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {inv.customerName || inv.vehicleReg || 'Walk-in'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {inv.invoiceNumber} · {formatDateTime(inv.invoiceDate)}
                  </p>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {formatINR(inv.grandTotal)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
