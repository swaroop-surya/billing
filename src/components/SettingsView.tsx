import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppTheme, PdfFormat, ShopSettings } from '../types';
import type { ShopSnapshot } from '../lib/offlineStorage';
import { downloadTextFile } from '../lib/format';
import { PWAInstallButton } from './PWAInstallButton';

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
      shopName: form.shopName.trim() || 'Mazer Auto Works',
      invoicePrefix: (form.invoicePrefix.trim() || 'MZ').toUpperCase().slice(0, 10),
    });
    setNotice('Shop settings saved.');
    setTimeout(() => setNotice(null), 3000);
  };

  const handleDownloadBackup = () => {
    const snap = onExportBackup();
    downloadTextFile(
      JSON.stringify(snap, null, 2),
      `mazer-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    );
    setNotice('Full backup downloaded.');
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
          setNotice('Shop backup restored successfully.');
        } else {
          setNotice('Invalid backup file format.');
        }
      } catch {
        setNotice('Could not read backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copySupabaseSql = async () => {
    try {
      const res = await fetch('/supabase_schema.sql');
      const sql = await res.text();
      await navigator.clipboard.writeText(sql);
      setNotice('Copied Supabase SQL setup script to clipboard.');
    } catch {
      setNotice('Download supabase_schema.sql using the button below.');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Shop Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Customize branding, tax, UPI QR, PDF format, cloud sync, and backups
        </p>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#16A34A]/15 text-[#15803D] dark:text-green-300 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}

      {/* Account & Cloud Sync */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-5 h-5 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {user ? user.email || 'Signed in' : 'Cloud Sync & Backup Account'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user ? 'Syncing securely with your cloud shop workspace' : 'Sign in with Google to sync across devices'}
              </p>
            </div>
          </div>
          {user ? (
            <button
              onClick={onSignOut}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" /> Switch / Sign Out
            </button>
          ) : (
            <button
              onClick={onSignIn}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" /> Google Sign In
            </button>
          )}
        </div>
        {user && (
          <button
            onClick={onSyncNow}
            disabled={syncing}
            className="min-h-[40px] px-4 rounded-xl bg-[#111827] dark:bg-slate-800 text-white text-xs font-semibold"
          >
            {syncing ? 'Syncing...' : 'Sync Shop Data Now'}
          </button>
        )}
      </section>

      {/* Main Shop Profile Form */}
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Shop Profile &amp; Branding</h2>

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
            <label className="block text-xs font-medium text-slate-500 mb-1">UPI ID (Auto QR on Invoices)</label>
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
              <span className="text-xs font-semibold truncate">Custom UPI QR</span>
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
            <label className="block text-xs font-medium text-slate-500 mb-1">Default PDF Format</label>
            <select
              value={form.pdfFormat}
              onChange={(e) => setForm({ ...form, pdfFormat: e.target.value as PdfFormat })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="a4">A4 Invoice</option>
              <option value="mobile">Compact Mobile PDF</option>
              <option value="thermal80">80mm Thermal Receipt</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Default GST Rate (%)</label>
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
          Enable GST / Tax by default on new bills
        </label>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Invoice Footer Message</label>
          <input
            type="text"
            value={form.footerMessage}
            onChange={(e) => setForm({ ...form, footerMessage: e.target.value })}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>

        {/* Theme Selector */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-2">Appearance</label>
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

      {/* Install PWA / Android APK */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Install as Mobile App / Full-Screen Android APK</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Why did a PWABuilder APK show the Chrome address bar? Android hides the browser bar only when your domain hosts a matching <code>/.well-known/assetlinks.json</code> fingerprint file from PWABuilder, <strong>or</strong> when packaged natively with Capacitor.
        </p>
        <PWAInstallButton />

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <p className="font-bold text-slate-900 dark:text-white">Option 1 — Remove Browser Bar in PWABuilder APK:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Unzip the package PWABuilder gave you and open <strong>assetlinks.json</strong>.</li>
            <li>Copy the <strong>package_name</strong> and <strong>sha256_cert_fingerprints</strong> value from it.</li>
            <li>Replace the placeholder in <code>public/.well-known/assetlinks.json</code> and republish the app.</li>
            <li>Reopen the APK — the address bar disappears and it opens full-screen.</li>
          </ol>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.origin).then(() => {
                setNotice('Copied current app URL to clipboard.');
              }).catch(() => undefined);
            }}
            className="min-h-[38px] px-3 rounded-lg bg-[#111827] dark:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" /> Copy App URL
          </button>
        </div>

        <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 p-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
          <p className="font-bold text-slate-900 dark:text-white">Option 2 — 100% Native APK (Never Uses Chrome):</p>
          <p>Export this project to GitHub/local using the included <code>capacitor.config.ts</code> and run:</p>
          <pre className="p-2 rounded-lg bg-[#111827] text-slate-100 text-[11px] overflow-x-auto font-mono">
{`npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android && npx cap sync android
npx cap open android`}
          </pre>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Backup &amp; Restore</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[42px] px-4 rounded-xl bg-[#111827] dark:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export Full Backup (JSON)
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

      {/* Supabase PostgreSQL Setup SQL */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#2563EB]" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Database Setup SQL (Supabase / PostgreSQL)</h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Use this ready-to-run PostgreSQL script (tables, unique barcode index, RLS policies, historical cost snapshots) if you also want to deploy a self-hosted Supabase backend.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copySupabaseSql}
            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Copy className="w-4 h-4" /> Copy SQL Script
          </button>
          <a
            href="/supabase_schema.sql"
            download="supabase_schema.sql"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Download supabase_schema.sql
          </a>
        </div>
      </section>
    </div>
  );
};
