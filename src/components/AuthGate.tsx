import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  ReceiptText,
  ScanBarcode,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  authError: string | null;
  signingIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleRedirect: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  authError,
  signingIn,
  onGoogleSignIn,
  onGoogleRedirect,
}) => {
  return (
    <div className="min-h-screen bg-[#111827] text-white flex flex-col lg:flex-row">
      {/* Left Hero Panel (Desktop) / Compact Top Banner (Mobile) */}
      <div className="relative lg:w-1/2 overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14 min-h-[260px] lg:min-h-screen">
        <img
          src="/src/assets/images/workshop_hero_banner_1797741512850.jpg"
          alt="Modern mechanic workshop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#111827]/75 to-[#111827]/55" />

        <div className="relative flex items-center gap-3">
          <img src="/icon.svg" alt="Mazer Billing" className="w-10 h-10 rounded-xl shadow-lg" />
          <span
            className="text-xl font-bold tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Mazer Billing
          </span>
        </div>

        <div className="relative mt-8 lg:mt-0 space-y-4 max-w-md">
          <h1
            className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight [text-wrap:balance]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Fast workshop billing for every mechanic shop.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Sign in with your business Gmail to open your private dashboard, inventory, customer records, and invoices.
          </p>

          <div className="hidden sm:grid grid-cols-1 gap-2.5 pt-3 text-sm text-slate-200">
            <div className="flex items-center gap-2.5">
              <ScanBarcode className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>Continuous camera barcode scanning</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ReceiptText className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>A4, mobile &amp; 80mm thermal PDF invoices</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>Separate private workspace per Gmail account</span>
            </div>
          </div>
        </div>

        <p className="relative hidden lg:block text-xs text-slate-400">
          Works offline on mobile · Syncs automatically when online
        </p>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-[#F3F4F6] dark:bg-[#0B0F19] text-[#1F2937] dark:text-slate-100 rounded-t-3xl lg:rounded-none -mt-5 lg:mt-0 relative z-10">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-6">
          <div className="space-y-1.5">
            <h2
              className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Sign in to your shop
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Each business owner&apos;s Gmail opens its own saved inventory, services, and bill history.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-2.5">
              <p className="text-xs font-semibold text-[#DC2626] break-words leading-relaxed">{authError}</p>
              <button
                type="button"
                onClick={onGoogleRedirect}
                disabled={signingIn}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-60"
              >
                Use Mobile Redirect Sign-In
              </button>
            </div>
          )}

          <button
            onClick={onGoogleSignIn}
            disabled={signingIn}
            className="w-full min-h-[54px] px-5 rounded-xl bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 dark:text-[#111827] text-white font-bold text-base inline-flex items-center justify-center gap-3 shadow-md transition-all active:scale-[0.98] disabled:opacity-65"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                {/* Clean Google 'G' mark */}
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                Continue with Gmail
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onGoogleRedirect}
            disabled={signingIn}
            className="w-full py-2 text-xs font-semibold text-[#2563EB] hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors disabled:opacity-60"
          >
            Using mobile or APK? Try Redirect Sign-In
          </button>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>Multi-owner ready: switch Gmail accounts anytime to manage separate workshops.</span>
            </div>
            <div className="flex items-start gap-2">
              <Database className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>Your data stays private and synced across phones and desktop browsers.</span>
            </div>
          </div>

          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
};

interface ShopOnboardingProps {
  userEmail: string;
  userDisplayName: string;
  onComplete: (shopName: string, phone: string, withSampleData: boolean) => void;
  busy: boolean;
}

export const ShopOnboarding: React.FC<ShopOnboardingProps> = ({
  userEmail,
  userDisplayName,
  onComplete,
  busy,
}) => {
  const defaultName = userDisplayName ? `${userDisplayName.split(' ')[0]}'s Auto Works` : 'My Auto Workshop';
  const [shopName, setShopName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [withSample, setWithSample] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(shopName.trim() || 'My Auto Workshop', phone.trim(), withSample);
  };

  return (
    <div className="min-h-screen bg-[#111827] flex items-center justify-center p-4 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#2563EB]/10 flex items-center justify-center shrink-0">
            <Store className="w-6 h-6 text-[#2563EB]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              Set up your shop
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{userEmail}</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Workshop / Business Name *
            </label>
            <input
              required
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Sri Sai Bike & Car Service"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Shop Mobile Number (for invoices)
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Starting Catalog</p>
            <button
              type="button"
              onClick={() => setWithSample(false)}
              className={`w-full p-3 rounded-xl border text-left transition-colors ${
                !withSample
                  ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <p className="text-sm font-bold">Start Fresh (Recommended)</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Includes 23 editable mechanic services, empty inventory &amp; bills ready for real use.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setWithSample(true)}
              className={`w-full p-3 rounded-xl border text-left transition-colors ${
                withSample
                  ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <p className="text-sm font-bold">Include Sample Products &amp; Bills</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preload editable demo spare parts, prices, and sample invoices for testing.
              </p>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[50px] rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-65 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {busy ? 'Creating your workspace...' : 'Open My Dashboard'}
        </button>
      </form>
    </div>
  );
};
