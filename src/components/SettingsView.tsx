import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Download,
  LogIn,
  LogOut,
  Moon,
  Phone,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppTheme, PdfFormat, ShopSettings } from '../types';
import type { ShopSnapshot } from '../lib/offlineStorage';
import { downloadTextFile } from '../lib/format';

interface SettingsViewProps {
  settings: ShopSettings;
  user: User | null;
  syncing: boolean;
  onSaveSettings: (next: ShopSettings) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onExportBackup: () => ShopSnapshot;
  onImportBackup: (data: ShopSnapshot) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  user,
  syncing,
  onSaveSettings,
  onSignIn,
  onSignOut,
  onSyncNow,
  onExportBackup,
  onImportBackup,
}) => {
  const [form, setForm] = useState<ShopSettings>({ ...settings });
  const [notice, setNotice] = useState<string | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const qrRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (file: File | undefined, field: 'logoDataUrl' | 'upiQrDataUrl') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 260;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png', 0.85);
          setForm((prev) => ({ ...prev, [field]: dataUrl }));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      shopName: form.shopName.trim() || 'EasyBill',
      invoicePrefix: (form.invoicePrefix.trim() || 'EB').toUpperCase().slice(0, 10),
    });
    setNotice('Settings saved.');
    setTimeout(() => setNotice(null), 3000);
  };

  const handleDownloadBackup = () => {
    const snap = onExportBackup();
    downloadTextFile(
      JSON.stringify(snap, null, 2),
      `easybill-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    );
    setNotice('Backup downloaded.');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as ShopSnapshot;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.invoices)) {
          onImportBackup(parsed);
          if (parsed.settings) setForm({ ...parsed.settings });
          setNotice('Backup restored.');
        } else {
          setNotice('Invalid backup file.');
        }
      } catch {
        setNotice('Could not read backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Settings</h1>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#16A34A]/15 text-[#15803D] dark:text-green-300 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}

      {/* Account & Sync */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-5 h-5 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {user ? user.email || 'Signed in' : 'Gmail Account'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user ? 'Synced to your private account' : 'Sign in to sync across devices'}
              </p>
            </div>
          </div>
          {user ? (
            <button
              onClick={onSignOut}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          ) : (
            <button
              onClick={onSignIn}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" /> Sign In
            </button>
          )}
        </div>
        {user && (
          <button
            onClick={onSyncNow}
            disabled={syncing}
            className="min-h-[40px] px-4 rounded-xl bg-[#111827] dark:bg-slate-800 text-white text-xs font-semibold"
          >
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
        )}
      </section>

      {/* Main Shop Profile Form */}
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Shop Details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Shop Name</label>
            <input
              type="text"
              value={form.shopName}
              onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Invoice Prefix</label>
            <input
              type="text"
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono uppercase"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-500 mb-1">Shop Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">WhatsApp Number</label>
            <input
              type="tel"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">GSTIN (Optional)</label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">UPI ID (QR on Bills)</label>
            <input
              type="text"
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="yourshop@upi"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
        </div>

        {/* Logo & Custom QR Uploads */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {form.logoDataUrl ? (
                <img src={form.logoDataUrl} alt="Shop Logo" className="w-10 h-10 rounded-lg object-contain bg-white border" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400">
                  LOGO
                </div>
              )}
              <span className="text-xs font-semibold truncate">Shop Logo</span>
            </div>
            <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], 'logoDataUrl')} />
            <button
              type="button"
              onClick={() => logoRef.current?.click()}
              className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              Upload
            </button>
          </div>

          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {form.upiQrDataUrl ? (
                <img src={form.upiQrDataUrl} alt="UPI QR" className="w-10 h-10 rounded-lg object-contain bg-white border" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400">
                  QR
                </div>
              )}
              <span className="text-xs font-semibold truncate">UPI QR</span>
            </div>
            <input ref={qrRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], 'upiQrDataUrl')} />
            <button
              type="button"
              onClick={() => qrRef.current?.click()}
              className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              Upload
            </button>
          </div>
        </div>

        {/* Defaults */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">PDF Size</label>
            <select
              value={form.pdfFormat}
              onChange={(e) => setForm({ ...form, pdfFormat: e.target.value as PdfFormat })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="a4">A4 Invoice</option>
              <option value="mobile">Compact Mobile</option>
              <option value="thermal80">80mm Thermal</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Default GST (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.defaultTaxRate}
              onChange={(e) => setForm({ ...form, defaultTaxRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Default Discount (₹)</label>
            <input
              type="number"
              min={0}
              value={form.defaultDiscount}
              onChange={(e) => setForm({ ...form, defaultDiscount: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={form.taxEnabled}
            onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#2563EB]"
          />
          Enable GST on new bills by default
        </label>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Bill Footer Note</label>
          <input
            type="text"
            value={form.footerMessage}
            onChange={(e) => setForm({ ...form, footerMessage: e.target.value })}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>

        {/* Theme Selector */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-2">Theme</label>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
            {([
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
            ] as const).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setForm({ ...form, theme: t.id as AppTheme });
                    onSaveSettings({ ...form, theme: t.id as AppTheme });
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    form.theme === t.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-bold"
        >
          Save Settings
        </button>
      </form>

      {/* Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Backup &amp; Restore</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[42px] px-4 rounded-xl bg-[#111827] dark:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export Backup
          </button>
          <input ref={backupRef} type="file" accept=".json" className="hidden" onChange={handleRestoreFile} />
          <button
            type="button"
            onClick={() => backupRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" /> Restore Backup
          </button>
        </div>
      </section>

      {/* Developer Credit */}
      <footer className="py-5 text-center space-y-1.5">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Made by <span className="font-bold text-slate-800 dark:text-slate-200">Swanit Solutions</span>
        </p>
        <a
          href="tel:8143203532"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2563EB] hover:underline tabular-nums"
        >
          <Phone className="w-3.5 h-3.5" />
          8143203532
        </a>
      </footer>
    </div>
  );
};
