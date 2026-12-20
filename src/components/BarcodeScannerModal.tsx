import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { CameraOff, CheckCircle2, Keyboard, Plus, RefreshCw, ScanBarcode, X } from 'lucide-react';
import { playScanBeep } from '../lib/format';

interface BarcodeScannerModalProps {
  open: boolean;
  mode?: 'billing' | 'lookup';
  onClose: () => void;
  onScan: (barcode: string) => { found: boolean; label: string; qty?: number };
  onRegisterBarcode?: (barcode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  mode = 'billing',
  onClose,
  onScan,
  onRegisterBarcode,
}) => {
  const readerId = 'mazer-barcode-reader';
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [lastFeedback, setLastFeedback] = useState<{ found: boolean; code: string; label: string; qty?: number } | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [showManual, setShowManual] = useState(false);

  const handleDetectedCode = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    const now = Date.now();
    // Prevent accidental duplicate scan from same camera frame
    if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1800) {
      return;
    }
    lastScanRef.current = { code, time: now };
    playScanBeep();

    const result = onScan(code);
    setLastFeedback({ found: result.found, code, label: result.label, qty: result.qty });
    if (result.found) {
      setScanCount((c) => c + 1);
      if (mode === 'lookup') {
        stopScanner();
        onClose();
      }
    }
  };

  const stopScanner = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
    }
  };

  const startScanner = async () => {
    setCameraState('starting');
    setErrorMsg('');
    await stopScanner();

    try {
      const formatsToSupport = [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
      ];

      const instance = new Html5Qrcode(readerId, { formatsToSupport, verbose: false });
      scannerRef.current = instance;

      await instance.start(
        { facingMode: 'environment' },
        {
          fps: 12,
          qrbox: { width: 260, height: 140 },
          aspectRatio: 1.33,
        },
        (decodedText) => {
          handleDetectedCode(decodedText);
        },
        () => {
          // Per-frame miss is expected
        },
      );
      setCameraState('active');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCameraState('error');
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')) {
        setErrorMsg('Camera permission denied. Allow camera access in browser settings or enter the barcode manually below.');
      } else {
        setErrorMsg('Unable to start camera on this device. You can type or paste a barcode below.');
      }
      setShowManual(true);
    }
  };

  useEffect(() => {
    if (!open) {
      stopScanner();
      setLastFeedback(null);
      setScanCount(0);
      setManualCode('');
      setShowManual(false);
      return;
    }

    const timer = setTimeout(() => {
      startScanner();
    }, 120);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    lastScanRef.current = { code: '', time: 0 };
    handleDetectedCode(manualCode.trim());
    setManualCode('');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#111827]/95 text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <ScanBarcode className="w-5 h-5 text-[#F97316] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold truncate">
              {mode === 'lookup' ? 'Scan Product Barcode' : 'Continuous Barcode Scan'}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              EAN-13 · EAN-8 · UPC-A · Code 128{scanCount > 0 ? ` · ${scanCount} added` : ''}
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            stopScanner();
            onClose();
          }}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
          aria-label="Close scanner"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Camera Viewfinder */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-4 overflow-y-auto">
        <div className="w-full max-w-md rounded-2xl overflow-hidden bg-black relative border border-white/10 shadow-2xl">
          <div id={readerId} className="w-full min-h-[260px]" />

          {cameraState === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111827] gap-3">
              <RefreshCw className="w-7 h-7 text-[#F97316] animate-spin" />
              <p className="text-sm text-slate-300">Starting camera...</p>
            </div>
          )}

          {cameraState === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111827] p-6 text-center gap-3">
              <CameraOff className="w-9 h-9 text-amber-400" />
              <p className="text-sm text-slate-200 max-w-xs">{errorMsg}</p>
              <button
                onClick={startScanner}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-sm font-medium inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Retry Camera
              </button>
            </div>
          )}
        </div>

        {/* Instant feedback toast */}
        {lastFeedback && (
          <div
            className={`w-full max-w-md mt-4 p-3.5 rounded-xl border ${
              lastFeedback.found
                ? 'bg-[#16A34A]/20 border-[#16A34A]/50 text-green-100'
                : 'bg-[#DC2626]/20 border-[#DC2626]/50 text-red-100'
            }`}
          >
            {lastFeedback.found ? (
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{lastFeedback.label}</p>
                  <p className="text-xs text-green-200/90 tabular-nums">
                    Barcode {lastFeedback.code}
                    {lastFeedback.qty ? ` · Qty in bill: ${lastFeedback.qty}` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Product not found</p>
                  <p className="text-xs text-red-200/90 font-mono truncate">{lastFeedback.code}</p>
                </div>
                {onRegisterBarcode && (
                  <button
                    onClick={() => {
                      const code = lastFeedback.code;
                      stopScanner();
                      onClose();
                      onRegisterBarcode(code);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Register
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Manual entry toggle & fallback */}
        <div className="w-full max-w-md mt-4">
          {!showManual && (
            <button
              onClick={() => setShowManual(true)}
              className="w-full min-h-[44px] rounded-xl border border-white/15 text-slate-200 hover:bg-white/10 text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Keyboard className="w-4 h-4" /> Enter Barcode Manually
            </button>
          )}
          {showManual && (
            <form onSubmit={submitManual} className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Type barcode (e.g. 8901234500012)"
                className="flex-1 min-h-[48px] px-3.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-slate-400 text-sm font-mono focus:outline-none focus:border-[#F97316]"
              />
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Add
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Bottom Done Bar */}
      <div className="px-4 py-3 border-t border-white/10 pb-safe bg-[#111827]">
        <div className="max-w-md mx-auto flex gap-3">
          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="flex-1 min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold"
          >
            {mode === 'lookup' ? 'Cancel' : `Done${scanCount > 0 ? ` (${scanCount} Scanned)` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
};
