import type { BillingTotals, CartItem, DiscountType, Invoice, Product } from '../types';

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumberIN(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function isSameLocalDay(iso: string, ref: Date = new Date()): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateInvoiceNumber(prefix: string, seq: number, date = new Date()): string {
  const cleanPrefix = (prefix || 'MZ').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'MZ';
  const year = date.getFullYear();
  return `${cleanPrefix}-${year}-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function generateSku(category: string, name: string): string {
  const catCode = (category || 'SP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'SPR';
  const nameCode = (name || 'ITM').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'ITM';
  const num = Math.floor(100 + Math.random() * 900);
  return `${catCode}-${nameCode}-${num}`;
}

export function calculateBillingTotals(
  items: CartItem[],
  additionalCharges: number,
  discountType: DiscountType,
  discountValue: number,
  taxEnabled: boolean,
  taxRate: number,
  roundEnabled: boolean,
): BillingTotals {
  let productSubtotal = 0;
  let serviceSubtotal = 0;

  for (const item of items) {
    const lineTotal = Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.unitPrice) || 0);
    if (item.itemType === 'product') {
      productSubtotal += lineTotal;
    } else {
      serviceSubtotal += lineTotal;
    }
  }

  const extra = Math.max(0, Number(additionalCharges) || 0);
  const grossSubtotal = productSubtotal + serviceSubtotal + extra;

  const safeDiscVal = Math.max(0, Number(discountValue) || 0);
  const rawDiscount = discountType === 'percent' ? (grossSubtotal * Math.min(100, safeDiscVal)) / 100 : safeDiscVal;
  const discountAmount = Math.min(grossSubtotal, Math.round(rawDiscount * 100) / 100);

  const taxableAmount = Math.max(0, grossSubtotal - discountAmount);
  const taxAmount = taxEnabled ? Math.round((taxableAmount * Math.max(0, Math.min(100, taxRate))) ) / 100 : 0;

  const rawTotal = Math.round((taxableAmount + taxAmount) * 100) / 100;
  const grandTotal = roundEnabled ? Math.round(rawTotal) : rawTotal;
  const roundOff = Math.round((grandTotal - rawTotal) * 100) / 100;

  return {
    productSubtotal: Math.round(productSubtotal * 100) / 100,
    serviceSubtotal: Math.round(serviceSubtotal * 100) / 100,
    grossSubtotal: Math.round(grossSubtotal * 100) / 100,
    discountAmount,
    taxableAmount: Math.round(taxableAmount * 100) / 100,
    taxAmount,
    rawTotal,
    roundOff,
    grandTotal,
  };
}

export function playScanBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
      setTimeout(() => {
        ctx.close().catch(() => undefined);
      }, 200);
    }
  } catch {
    // Ignore audio errors when restricted
  }
  try {
    if (navigator.vibrate) {
      navigator.vibrate(60);
    }
  } catch {
    // Ignore vibration errors
  }
}

export function escapeCsvCell(val: string | number | boolean | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(content: string, filename: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportProductsToCsv(products: Product[]): void {
  const header = [
    'Name',
    'Barcode',
    'SKU',
    'Category',
    'Brand',
    'Purchase Price',
    'Selling Price',
    'Stock',
    'Min Stock',
    'HSN Code',
    'GST %',
    'Favorite',
  ];
  const rows = products.map((p) =>
    [
      p.name,
      p.barcode,
      p.sku,
      p.category,
      p.brand,
      p.purchasePrice,
      p.sellingPrice,
      p.stock,
      p.minStock,
      p.hsnCode || '',
      p.gstRate ?? 0,
      p.isFavorite ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  downloadTextFile([header.join(','), ...rows].join('\n'), `mazer-inventory-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function buildWhatsAppReminderText(invoice: Invoice, shopName: string, upiId?: string): string {
  const customer = invoice.customerName || 'Customer';
  const vehicle = invoice.vehicleReg ? ` for vehicle ${invoice.vehicleReg}` : '';
  const upiLine = upiId ? `\nUPI ID: ${upiId}` : '';
  return `Hello ${customer},\n\nGentle payment reminder from ${shopName}.\nInvoice: ${invoice.invoiceNumber}${vehicle}\nTotal Bill: ${formatINR(invoice.grandTotal)}\nAmount Paid: ${formatINR(invoice.amountPaid)}\nBalance Due: ${formatINR(invoice.balanceDue)}${upiLine}\n\nThank you!`;
}

export function buildWhatsAppInvoiceSummary(invoice: Invoice, shopName: string, upiId?: string): string {
  const lines = [
    `*${shopName}*`,
    `Invoice: ${invoice.invoiceNumber}`,
    invoice.customerName ? `Customer: ${invoice.customerName}` : '',
    invoice.vehicleReg ? `Vehicle: ${invoice.vehicleReg} ${invoice.vehicleModel}`.trim() : '',
    '---',
    ...invoice.items.map((it) => `${it.name} x${it.qty} = ${formatINR(it.qty * it.unitPrice)}`),
    '---',
    `Total: *${formatINR(invoice.grandTotal)}*`,
    `Paid: ${formatINR(invoice.amountPaid)} (${invoice.paymentMethod})`,
    invoice.balanceDue > 0 ? `Balance Due: *${formatINR(invoice.balanceDue)}*` : 'Status: PAID',
    upiId && invoice.balanceDue > 0 ? `UPI: ${upiId}` : '',
    'Thank you for visiting!',
  ].filter(Boolean);
  return lines.join('\n');
}
