import React, { useState } from 'react';
import { Loader2, Store } from 'lucide-react';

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
    <div className="min-h-screen bg-[#111827] flex items-center justify-center p-5">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-7 shadow-2xl space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <img src="/icon.svg" alt="EasyBill" className="w-14 h-14 rounded-2xl shadow-md" />
          <div>
            <h1
              className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              EasyBill
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Sign in with Gmail to open your shop
            </p>
          </div>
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
              Try Redirect Sign-In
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

        <p className="text-center text-xs text-slate-400 dark:text-slate-500">
          Your bills and stock stay private to your Gmail account.
        </p>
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
  const defaultName = userDisplayName ? `${userDisplayName.split(' ')[0]}'s Workshop` : 'My Workshop';
  const [shopName, setShopName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [withSample, setWithSample] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(shopName.trim() || 'My Workshop', phone.trim(), withSample);
  };

  return (
    <div className="min-h-screen bg-[#111827] flex items-center justify-center p-5">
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
              Shop Name *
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
              Shop Mobile Number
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
            <button
              type="button"
              onClick={() => setWithSample(false)}
              className={`w-full p-3 rounded-xl border text-left transition-colors ${
                !withSample
                  ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <p className="text-sm font-bold">Start Fresh</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Empty inventory &amp; bills ready for real use.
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
              <p className="text-sm font-bold">Load Sample Data</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try the app with sample spare parts &amp; bills.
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
          {busy ? 'Setting up...' : 'Open EasyBill'}
        </button>
      </form>
    </div>
  );
};
