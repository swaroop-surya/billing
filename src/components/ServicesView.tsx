import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Plus, Search, Star, Trash2, Wrench, X } from 'lucide-react';
import { SERVICE_CATEGORIES, type ServiceItem } from '../types';
import { formatINR, generateId } from '../lib/format';

interface ServicesViewProps {
  services: ServiceItem[];
  onSaveService: (service: ServiceItem) => void;
  onDeleteService: (id: string) => void;
  onQuickAddToBill: (service: ServiceItem) => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  onSaveService,
  onDeleteService,
  onQuickAddToBill,
}) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((s) => (showArchived ? s.isArchived : !s.isArchived))
      .filter((s) => cat === 'All' || s.category === cat)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q),
      )
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name));
  }, [services, query, cat, showArchived]);

  const openNew = () => {
    setEditing({
      id: generateId('srv'),
      name: '',
      defaultPrice: 0,
      category: 'General Maintenance',
      description: '',
      isFavorite: false,
      isArchived: false,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    onSaveService({
      ...editing,
      name: editing.name.trim(),
      defaultPrice: Math.max(0, Number(editing.defaultPrice) || 0),
      updatedAt: new Date().toISOString(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Service Catalog</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Labour &amp; maintenance rates (never reduces product stock)
          </p>
        </div>
        <button
          onClick={openNew}
          className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Service
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search service name or description..."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="All">All Categories</option>
          {SERVICE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
            showArchived
              ? 'bg-[#111827] text-white border-[#111827]'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
          }`}
        >
          {showArchived ? 'Showing Archived' : 'View Archived'}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-2 text-sm text-slate-500">No services found.</p>
          </div>
        ) : (
          filtered.map((s) => (
            <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{s.name}</span>
                  {s.isFavorite && <Star className="w-3.5 h-3.5 text-[#F97316] fill-[#F97316]" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {s.category}
                  {s.description ? ` · ${s.description}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white mr-1">
                  {formatINR(s.defaultPrice)}
                </span>
                {!s.isArchived && (
                  <button
                    onClick={() => onQuickAddToBill(s)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    + Bill
                  </button>
                )}
                <button
                  onClick={() => setEditing({ ...s })}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                  aria-label="Edit service"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onSaveService({ ...s, isArchived: !s.isArchived, updatedAt: new Date().toISOString() })}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                  title={s.isArchived ? 'Restore' : 'Archive'}
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteService(s.id)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-red-200 dark:border-red-900/50 text-[#DC2626]"
                  aria-label="Delete service"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-2xl pb-safe"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Service Details</h2>
              <button type="button" onClick={() => setEditing(null)} className="min-h-[38px] min-w-[38px] flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Service Name *</label>
              <input
                required
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Default Price (₹)</label>
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={editing.defaultPrice}
                  onChange={(e) => setEditing({ ...editing, defaultPrice: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Description (Optional)</label>
              <input
                type="text"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={editing.isFavorite}
                onChange={(e) => setEditing({ ...editing, isFavorite: e.target.checked })}
                className="w-4 h-4 accent-[#F97316]"
              />
              Show as Quick Service button on Billing
            </label>
            <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#2563EB] text-white text-sm font-bold">
              Save Service
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
