import React, { useState } from 'react';
import {
  Copy,
  Download,
  FilePlus2,
  MessageCircle,
  Printer,
  Share2,
  Wallet,
  X,
} from 'lucide-react';
import { PAYMENT_METHODS, type Invoice, type PaymentMethod, type PdfFormat, type ShopSettings } from '../types';
import {
  buildWhatsAppInvoiceSummary,
  buildWhatsAppReminderText,
  formatDateTime,
  formatINR,
} from '../lib/format';
import { downloadInvoicePdf, printInvoicePdf, shareInvoicePdf } from '../lib/pdfGenerator';

interface InvoiceModalProps {
  invoice: Invoice | null;
  settings: ShopSettings;
  isJustCreated?: boolean;
  onClose: () => void;
  onCreateNewBill?: () => void;
  onRecordPayment?: (invoiceId: string, amount: number, method: PaymentMethod, note: string) => void;
  onDuplicateAsDraft?: (invoice: Invoice) => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  invoice,
  settings,
  isJustCreated = false,
  onClose,
  onCreateNewBill,
  onRecordPayment,
  onDuplicateAsDraft,
}) => {
  const [format, setFormat] = useState<PdfFormat>(settings.pdfFormat || 'a4');
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payNote, setPayNote] = useState('');

  if (!invoice) return null;

  const productItems = invoice.items.filter((i) => i.itemType === 'product');
  const serviceItems = invoice.items.filter((i) => i.itemType === 'service');

  const handleDownload = async () => {
    setBusy('download');
    try {
      await downloadInvoicePdf(invoice, settings, format);
      setFeedback(`Downloaded ${invoice.invoiceNumber}.pdf (${format.toUpperCase()})`);
    } catch {
      setFeedback('Could not generate PDF. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      const res = await shareInvoicePdf(invoice, settings, format);
      setFeedback(res === 'shared' ? 'Shared invoice successfully.' : 'Sharing unavailable on this browser — PDF downloaded.');
    } catch {
      setFeedback('Could not share PDF.');
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = async () => {
    setBusy('print');
    try {
      await printInvoicePdf(invoice, settings, format);
    } catch {
      setFeedback('Print failed — downloading PDF instead.');
    } finally {
      setBusy(null);
    }
  };

  const cleanPhone = (invoice.customerPhone || '').replace(/\D/g, '');
  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const waText =
    invoice.balanceDue > 0
      ? buildWhatsAppReminderText(invoice, settings.shopName, settings.upiId)
      : buildWhatsAppInvoiceSummary(invoice, settings.shopName, settings.upiId);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`;

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0 || !onRecordPayment) return;
    onRecordPayment(invoice.id, Math.min(invoice.balanceDue, amt), payMethod, payNote);
    setPayAmount('');
    setPayNote('');
    setShowPayForm(false);
    setFeedback(`Recorded ${formatINR(Math.min(invoice.balanceDue, amt))} payment.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[94vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#111827] text-white flex items-center justify-between">
          <div>
            <p className="text-xs text-orange-300 font-semibold">
              {isJustCreated ? 'Invoice Saved Successfully' : 'Invoice Details'}
            </p>
            <h2 className="text-lg font-bold font-mono">{invoice.invoiceNumber}</h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
            aria-label="Close invoice preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Invoice Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {feedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-[#2563EB] dark:text-blue-300">
              {feedback}
            </div>
          )}

          {/* PDF Format Picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">PDF Format</span>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {([
                { id: 'a4', label: 'A4 PDF' },
                { id: 'mobile', label: 'Mobile PDF' },
                { id: 'thermal80', label: '80mm Thermal' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setFormat(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    format === opt.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Crisp Receipt Sheet Preview */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4">
            <div className="flex flex-wrap justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{settings.shopName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{settings.address}</p>
                {settings.phone && <p className="text-xs text-slate-500 dark:text-slate-400">Ph: {settings.phone}</p>}
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(invoice.invoiceDate)}</p>
                <p
                  className={`text-sm font-bold mt-0.5 ${
                    invoice.paymentStatus === 'Paid'
                      ? 'text-[#16A34A]'
                      : invoice.paymentStatus === 'Partially Paid'
                      ? 'text-amber-600'
                      : 'text-[#DC2626]'
                  }`}
                >
                  {invoice.paymentStatus}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500">Customer: </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {invoice.customerName || 'Walk-in Customer'}
                </span>
                {invoice.customerPhone && <span className="text-slate-500"> · {invoice.customerPhone}</span>}
              </div>
              <div>
                <span className="text-slate-500">Vehicle: </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {invoice.vehicleReg || '—'} {invoice.vehicleModel}
                </span>
              </div>
            </div>

            {productItems.length > 0 && (
              <div>
                <p className="text-xs font-bold text-[#2563EB] mb-1.5">Products &amp; Parts</p>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 text-xs">
                  {productItems.map((it) => (
                    <div key={it.lineId} className="py-1.5 flex justify-between gap-2">
                      <span>
                        {it.name} <span className="text-slate-500">× {it.qty} @ {formatINR(it.unitPrice)}</span>
                      </span>
                      <span className="font-bold tabular-nums">{formatINR(it.qty * it.unitPrice)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {serviceItems.length > 0 && (
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Services &amp; Labour</p>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 text-xs">
                  {serviceItems.map((it) => (
                    <div key={it.lineId} className="py-1.5 flex justify-between gap-2">
                      <span>
                        {it.name} <span className="text-slate-500">× {it.qty} @ {formatINR(it.unitPrice)}</span>
                      </span>
                      <span className="font-bold tabular-nums">{formatINR(it.qty * it.unitPrice)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1 text-xs">
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(invoice.discountAmount)}</span>
                </div>
              )}
              {invoice.taxEnabled && invoice.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Tax ({invoice.taxRate}%)</span>
                  <span className="tabular-nums">{formatINR(invoice.taxAmount, true)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-1">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-[#16A34A] font-semibold">
                <span>Paid ({invoice.paymentMethod})</span>
                <span className="tabular-nums">{formatINR(invoice.amountPaid)}</span>
              </div>
              {invoice.balanceDue > 0 && (
                <div className="flex justify-between text-[#DC2626] font-bold">
                  <span>Balance Due</span>
                  <span className="tabular-nums">{formatINR(invoice.balanceDue)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Record Additional Payment */}
          {invoice.balanceDue > 0 && onRecordPayment && (
            <div className="space-y-2">
              {!showPayForm ? (
                <button
                  onClick={() => {
                    setPayAmount(String(invoice.balanceDue));
                    setShowPayForm(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Wallet className="w-4 h-4" /> Settle / Record Payment ({formatINR(invoice.balanceDue)} due)
                </button>
              ) : (
                <form onSubmit={handleRecordPayment} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      min={1}
                      max={invoice.balanceDue}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount"
                      className="min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold tabular-nums"
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="min-h-[42px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    >
                      {PAYMENT_METHODS.filter((m) => m !== 'Credit / Pending').map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Optional note (e.g. GPay ref)"
                    className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 min-h-[40px] rounded-lg bg-[#16A34A] text-white text-xs font-bold"
                    >
                      Save Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPayForm(false)}
                      className="px-4 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 pb-safe">
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={handleDownload}
              disabled={busy !== null}
              className="min-h-[46px] px-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4 shrink-0" />
              {busy === 'download' ? '...' : 'PDF'}
            </button>
            <button
              onClick={handleShare}
              disabled={busy !== null}
              className="min-h-[46px] px-2 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              {busy === 'share' ? '...' : 'Share'}
            </button>
            <button
              onClick={handlePrint}
              disabled={busy !== null}
              className="min-h-[46px] px-2 rounded-xl bg-[#111827] dark:bg-slate-700 hover:opacity-90 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4 shrink-0" />
              {busy === 'print' ? '...' : 'Print'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="flex-1 min-h-[42px] px-3 rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30 text-[#15803D] dark:text-green-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              {invoice.balanceDue > 0 ? 'WhatsApp Reminder' : 'WhatsApp Summary'}
            </a>
            {onDuplicateAsDraft && (
              <button
                onClick={() => {
                  onDuplicateAsDraft(invoice);
                  onClose();
                }}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
            )}
            {isJustCreated && onCreateNewBill && (
              <button
                onClick={() => {
                  onClose();
                  onCreateNewBill();
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FilePlus2 className="w-4 h-4" /> New Bill
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
