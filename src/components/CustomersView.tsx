import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, Users } from 'lucide-react';
import type { Customer, Invoice, ShopSettings } from '../types';
import { formatDateShort, formatINR } from '../lib/format';

interface CustomersViewProps {
  customers: Customer[];
  invoices: Invoice[];
  settings: ShopSettings;
  onOpenInvoice: (invoice: Invoice) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  invoices,
  onOpenInvoice,
}) => {
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const enriched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .map((c) => {
        const custInvoices = invoices
          .filter(
            (inv) =>
              inv.customerId === c.id ||
              (c.phone && inv.customerPhone === c.phone) ||
              c.vehicles.some((v) => v.regNumber && inv.vehicleReg.toUpperCase() === v.regNumber.toUpperCase()),
          )
          .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());

        const totalSpent = custInvoices.reduce((s, i) => s + i.grandTotal, 0) || c.totalSpent;
        return { ...c, custInvoices, totalSpent };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.vehicles.some(
            (v) => v.regNumber.toLowerCase().includes(q) || v.model.toLowerCase().includes(q),
          )
        );
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [customers, invoices, query]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Customers &amp; Vehicles
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {customers.length} customers · Automatically tracked when billing
        </p>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer name, phone, or vehicle reg number..."
          className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {enriched.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-2 text-sm text-slate-500">No customers match your search.</p>
          </div>
        ) : (
          enriched.map((c) => {
            const isOpen = expandedId === c.id;

            return (
              <div key={c.id} className="overflow-hidden">
                <button
                  onClick={() => setExpandedId(isOpen ? null : c.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {c.phone || 'No mobile'}
                      {c.vehicles.length > 0 && ` · ${c.vehicles.map((v) => v.regNumber).join(', ')}`}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Total: <strong>{formatINR(c.totalSpent)}</strong> · {c.custInvoices.length} visits
                      {c.lastVisit ? ` · Last ${formatDateShort(c.lastVisit)}` : ''}
                    </p>
                  </div>

                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800">
                    {c.vehicles.length > 0 && (
                      <div className="pt-3">
                        <p className="text-xs font-semibold text-slate-500 mb-1">Registered Vehicles</p>
                        <div className="flex flex-wrap gap-2">
                          {c.vehicles.map((v) => (
                            <span
                              key={v.regNumber}
                              className="text-xs font-mono text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700"
                            >
                              {v.regNumber} · {v.model || v.type}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-semibold text-slate-500 mb-1.5">Service History</p>
                      {c.custInvoices.length === 0 ? (
                        <p className="text-xs text-slate-500">No bills yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          {c.custInvoices.map((inv) => (
                            <button
                              key={inv.id}
                              onClick={() => onOpenInvoice(inv)}
                              className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold font-mono">{inv.invoiceNumber}</p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {formatDateShort(inv.invoiceDate)} · {inv.items.map((i) => i.name).join(', ')}
                                </p>
                              </div>
                              <p className="text-xs font-bold tabular-nums shrink-0 ml-2">{formatINR(inv.grandTotal)}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
