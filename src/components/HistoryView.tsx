import React, { useMemo, useState } from 'react';
import { ReceiptText, Search } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type Invoice,
  type PaymentMethod,
  type PaymentStatus,
} from '../types';
import { formatDateTime, formatINR } from '../lib/format';

interface HistoryViewProps {
  invoices: Invoice[];
  onOpenInvoice: (invoice: Invoice) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ invoices, onOpenInvoice }) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...invoices]
      .filter((inv) => {
        if (statusFilter !== 'All' && inv.paymentStatus !== statusFilter) return false;
        if (methodFilter !== 'All' && inv.paymentMethod !== methodFilter) return false;
        if (dateFilter && !inv.invoiceDate.startsWith(dateFilter)) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.customerPhone.toLowerCase().includes(q) ||
          inv.vehicleReg.toLowerCase().includes(q) ||
          inv.vehicleModel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
  }, [invoices, query, statusFilter, methodFilter, dateFilter]);

  const totalPending = filtered.reduce((sum, i) => sum + Math.max(0, i.balanceDue), 0);
  const totalAmount = filtered.reduce((sum, i) => sum + i.grandTotal, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Bill History</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} invoice(s) · Total {formatINR(totalAmount)}
            {totalPending > 0 ? ` · Pending ${formatINR(totalPending)}` : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Invoice #, name, phone, vehicle..."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | PaymentStatus)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="All">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Unpaid">Unpaid</option>
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'All' | PaymentMethod)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="All">All Methods</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <ReceiptText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="mt-2 text-sm text-slate-500">No invoices found matching your filters.</p>
          </div>
        ) : (
          filtered.map((inv) => (
            <button
              key={inv.id}
              onClick={() => onOpenInvoice(inv)}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
                    {inv.customerName || 'Walk-in Customer'}
                  </span>
                  {inv.pendingSync && (
                    <span className="text-[11px] font-semibold text-amber-600">· Pending sync</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {inv.vehicleReg ? `${inv.vehicleReg} · ` : ''}
                  {formatDateTime(inv.invoiceDate)} · {inv.paymentMethod} · {inv.items.length} items
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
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
                  {inv.balanceDue > 0 ? `${formatINR(inv.balanceDue)} due` : 'Paid'}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
