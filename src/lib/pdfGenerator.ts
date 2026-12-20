import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import type { Invoice, PdfFormat, ShopSettings } from '../types';
import { formatDateTime } from './format';

function pdfMoney(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

function pdfMoneyShort(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

async function generateUpiQrDataUrl(settings: ShopSettings, amount: number, invoiceNumber: string): Promise<string | null> {
  if (settings.upiQrDataUrl) return settings.upiQrDataUrl;
  if (!settings.upiId || !settings.upiId.includes('@')) return null;
  const amt = Math.max(0, amount).toFixed(2);
  const upiUri = `upi://pay?pa=${encodeURIComponent(settings.upiId.trim())}&pn=${encodeURIComponent(
    settings.shopName.trim(),
  )}&tn=${encodeURIComponent(`Invoice ${invoiceNumber}`)}${amount > 0 ? `&am=${amt}` : ''}&cu=INR`;
  try {
    return await QRCode.toDataURL(upiUri, { width: 180, margin: 1, color: { dark: '#111827', light: '#FFFFFF' } });
  } catch {
    return null;
  }
}

export async function buildInvoicePdfDoc(
  invoice: Invoice,
  settings: ShopSettings,
  formatOverride?: PdfFormat,
): Promise<jsPDF> {
  const format = formatOverride || settings.pdfFormat || 'a4';
  const qrDataUrl = await generateUpiQrDataUrl(
    settings,
    invoice.balanceDue > 0 ? invoice.balanceDue : invoice.grandTotal,
    invoice.invoiceNumber,
  );

  if (format === 'thermal80') {
    return buildThermal80Pdf(invoice, settings, qrDataUrl);
  }
  if (format === 'mobile') {
    return buildMobileCompactPdf(invoice, settings, qrDataUrl);
  }
  return buildA4Pdf(invoice, settings, qrDataUrl);
}

function buildA4Pdf(invoice: Invoice, settings: ShopSettings, qrDataUrl: string | null): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;

  // Deep navy top header bar
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(0, 38, pageW, 1.5, 'F');

  let textStartX = margin;
  if (settings.logoDataUrl) {
    try {
      doc.addImage(settings.logoDataUrl, margin, 7, 22, 22);
      textStartX = margin + 27;
    } catch {
      // Skip invalid logo data
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(settings.shopName || 'Mazer Auto Works', textStartX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(209, 213, 219);
  const addressLines = doc.splitTextToSize(settings.address || '', 92);
  doc.text(addressLines, textStartX, 22);
  const metaLineY = Math.min(34, 22 + addressLines.length * 4 + 1);
  const shopContact = [
    settings.phone ? `Ph: ${settings.phone}` : '',
    settings.gstin ? `GSTIN: ${settings.gstin}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  if (shopContact) {
    doc.text(shopContact, textStartX, metaLineY);
  }

  // Right invoice title block
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(settings.taxEnabled ? 'TAX INVOICE' : 'SERVICE INVOICE', pageW - margin, 14, { align: 'right' });

  doc.setFontSize(11);
  doc.setTextColor(249, 115, 22);
  doc.text(invoice.invoiceNumber, pageW - margin, 22, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(229, 231, 235);
  doc.text(formatDateTime(invoice.invoiceDate), pageW - margin, 28, { align: 'right' });

  const statusColor =
    invoice.paymentStatus === 'Paid' ? [22, 163, 74] : invoice.paymentStatus === 'Partially Paid' ? [217, 119, 6] : [220, 38, 38];
  doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
  doc.roundedRect(pageW - margin - 30, 30.5, 30, 5.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(invoice.paymentStatus.toUpperCase(), pageW - margin - 15, 34.3, { align: 'center' });

  // Customer & Vehicle info card
  let y = 46;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 24, 2, 2, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('BILLED TO', margin + 4, y + 6);
  doc.text('VEHICLE DETAILS', pageW / 2 + 4, y + 6);

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(invoice.customerName || 'Walk-in Customer', margin + 4, y + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(invoice.customerPhone ? `Mobile: ${invoice.customerPhone}` : 'Quick Cash Billing', margin + 4, y + 17.5);

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(invoice.vehicleReg || '—', pageW / 2 + 4, y + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  const vehDesc = [invoice.vehicleModel, invoice.vehicleType].filter(Boolean).join(' · ') || '—';
  doc.text(vehDesc, pageW / 2 + 4, y + 17.5);

  y += 30;

  const products = invoice.items.filter((i) => i.itemType === 'product');
  const services = invoice.items.filter((i) => i.itemType === 'service');

  const drawTable = (title: string, rows: typeof invoice.items, startIndex: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(37, 99, 235);
    doc.text(title, margin, y);
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['#', 'Description', 'Qty', 'Unit Price', 'Amount']],
      body: rows.map((item, idx) => [
        String(startIndex + idx + 1),
        item.hsnCode ? `${item.name}\nHSN: ${item.hsnCode}` : item.name,
        String(item.qty),
        pdfMoneyShort(item.unitPrice),
        pdfMoneyShort(item.qty * item.unitPrice),
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [17, 24, 39],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      styles: {
        fontSize: 8.8,
        cellPadding: 3,
        textColor: [31, 41, 55],
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 32, halign: 'right' },
        4: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
      },
      didDrawPage: (data) => {
        if (data.cursor) y = data.cursor.y;
      },
    });

    const lastAuto = doc as unknown as { lastAutoTable?: { finalY: number } };
    y = (lastAuto.lastAutoTable?.finalY || y) + 7;
  };

  if (products.length > 0) {
    drawTable(`PARTS & PRODUCTS (${products.length})`, products, 0);
  }
  if (services.length > 0) {
    drawTable(`SERVICES & LABOUR (${services.length})`, services, products.length);
  }

  // Ensure enough space for footer block
  if (y > 218) {
    doc.addPage();
    y = 18;
  }

  // Left: Notes + UPI QR
  const footerStartY = y;
  if (qrDataUrl) {
    try {
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, footerStartY, 34, 40, 2, 2, 'S');
      doc.addImage(qrDataUrl, margin + 3, footerStartY + 3, 28, 28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(31, 41, 55);
      doc.text('SCAN TO PAY (UPI)', margin + 17, footerStartY + 35, { align: 'center' });
      if (settings.upiId) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(100, 116, 139);
        doc.text(settings.upiId.slice(0, 24), margin + 17, footerStartY + 38.3, { align: 'center' });
      }
    } catch {
      // ignore QR draw error
    }
  }

  const notesX = qrDataUrl ? margin + 39 : margin;
  const notesW = qrDataUrl ? 62 : 95;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(17, 24, 39);
  doc.text('Payment Method', notesX, footerStartY + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(55, 65, 81);
  doc.text(invoice.paymentMethod, notesX, footerStartY + 9);

  if (invoice.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(17, 24, 39);
    doc.text('Notes', notesX, footerStartY + 17);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(75, 85, 99);
    const wrappedNotes = doc.splitTextToSize(invoice.notes, notesW);
    doc.text(wrappedNotes, notesX, footerStartY + 22);
  }

  // Right: Totals Summary
  const sumX = pageW - margin - 74;
  const sumValX = pageW - margin;
  let sy = footerStartY + 2;

  const drawRow = (label: string, val: string, bold = false, color: [number, number, number] = [31, 41, 55]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9.5 : 8.5);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(label, sumX, sy);
    doc.text(val, sumValX, sy, { align: 'right' });
    sy += bold ? 6.5 : 5.3;
  };

  if (invoice.productSubtotal > 0) drawRow('Parts Subtotal', pdfMoney(invoice.productSubtotal));
  if (invoice.serviceSubtotal > 0) drawRow('Service Subtotal', pdfMoney(invoice.serviceSubtotal));
  if (invoice.additionalCharges > 0) drawRow('Additional Charges', pdfMoney(invoice.additionalCharges));
  if (invoice.discountAmount > 0) drawRow('Discount', `- ${pdfMoney(invoice.discountAmount)}`, false, [22, 163, 74]);
  if (invoice.taxEnabled && invoice.taxAmount > 0) drawRow(`Tax (${invoice.taxRate}%)`, pdfMoney(invoice.taxAmount));
  if (Math.abs(invoice.roundOff) > 0.001) {
    drawRow('Round Off', `${invoice.roundOff >= 0 ? '+' : ''}${invoice.roundOff.toFixed(2)}`);
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(sumX, sy - 2, sumValX, sy - 2);
  sy += 2;
  drawRow('GRAND TOTAL', pdfMoney(invoice.grandTotal), true, [17, 24, 39]);
  drawRow('Amount Paid', pdfMoney(invoice.amountPaid), false, [22, 163, 74]);
  if (invoice.balanceDue > 0) {
    drawRow('Balance Due', pdfMoney(invoice.balanceDue), true, [220, 38, 38]);
  }

  // Footer
  const footerY = 282;
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, footerY - 6, pageW - margin, footerY - 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(17, 24, 39);
  doc.text(settings.footerMessage || 'Thank you for your business!', pageW / 2, footerY, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text(`Generated by Mazer Billing · ${invoice.invoiceNumber}`, pageW / 2, footerY + 5, { align: 'center' });

  return doc;
}

function buildMobileCompactPdf(invoice: Invoice, settings: ShopSettings, qrDataUrl: string | null): jsPDF {
  const estHeight = Math.max(190, 125 + invoice.items.length * 10 + (qrDataUrl ? 40 : 0));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [110, estHeight] });
  const pageW = 110;
  const m = 8;

  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(0, 28, pageW, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(settings.shopName || 'Mazer Auto Works', m, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(209, 213, 219);
  if (settings.phone) doc.text(`Ph: ${settings.phone}`, m, 16.5);
  doc.setTextColor(249, 115, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(invoice.invoiceNumber, pageW - m, 11, { align: 'right' });
  doc.setTextColor(209, 213, 219);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(formatDateTime(invoice.invoiceDate), pageW - m, 16.5, { align: 'right' });
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(invoice.paymentStatus.toUpperCase(), pageW - m, 22.5, { align: 'right' });

  let y = 36;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(invoice.customerName || 'Walk-in Customer', m, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(75, 85, 99);
  y += 4.5;
  const custMeta = [invoice.customerPhone, invoice.vehicleReg, invoice.vehicleModel].filter(Boolean).join(' · ');
  if (custMeta) {
    const lines = doc.splitTextToSize(custMeta, pageW - m * 2);
    doc.text(lines, m, y);
    y += lines.length * 4 + 2;
  } else {
    y += 2;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: m, right: m },
    head: [['Item', 'Qty', 'Rate', 'Total']],
    body: invoice.items.map((it) => [
      `${it.name} (${it.itemType === 'product' ? 'Part' : 'Service'})`,
      String(it.qty),
      pdfMoneyShort(it.unitPrice),
      pdfMoneyShort(it.qty * it.unitPrice),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235], fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 2 },
    columnStyles: {
      1: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 18, halign: 'right' },
      3: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
    },
  });

  const lastAuto = doc as unknown as { lastAutoTable?: { finalY: number } };
  y = (lastAuto.lastAutoTable?.finalY || y) + 6;

  const row = (l: string, v: string, bold = false, col: [number, number, number] = [31, 41, 55]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9.5 : 8);
    doc.setTextColor(col[0], col[1], col[2]);
    doc.text(l, m, y);
    doc.text(v, pageW - m, y, { align: 'right' });
    y += bold ? 5.5 : 4.5;
  };

  if (invoice.discountAmount > 0) row('Discount', `- ${pdfMoneyShort(invoice.discountAmount)}`, false, [22, 163, 74]);
  if (invoice.taxEnabled && invoice.taxAmount > 0) row(`Tax (${invoice.taxRate}%)`, pdfMoneyShort(invoice.taxAmount));
  row('TOTAL', pdfMoney(invoice.grandTotal), true, [17, 24, 39]);
  row(`Paid (${invoice.paymentMethod})`, pdfMoney(invoice.amountPaid), false, [22, 163, 74]);
  if (invoice.balanceDue > 0) row('Balance Due', pdfMoney(invoice.balanceDue), true, [220, 38, 38]);

  if (qrDataUrl) {
    y += 3;
    try {
      doc.addImage(qrDataUrl, pageW / 2 - 14, y, 28, 28);
      y += 32;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(75, 85, 99);
      doc.text(`Scan to pay · ${settings.upiId}`, pageW / 2, y, { align: 'center' });
      y += 5;
    } catch {
      // ignore
    }
  }

  y += 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(17, 24, 39);
  doc.text(settings.footerMessage || 'Thank you!', pageW / 2, y, { align: 'center' });

  return doc;
}

function buildThermal80Pdf(invoice: Invoice, settings: ShopSettings, qrDataUrl: string | null): jsPDF {
  const estHeight = Math.max(150, 105 + invoice.items.length * 9 + (qrDataUrl ? 34 : 0));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, estHeight] });
  const w = 80;
  const m = 4;
  let y = 8;

  doc.setFont('courier', 'bold');
  doc.setFontSize(12);
  doc.text((settings.shopName || 'MAZER AUTO WORKS').toUpperCase(), w / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  if (settings.address) {
    const addr = doc.splitTextToSize(settings.address, w - m * 2);
    doc.text(addr, w / 2, y, { align: 'center' });
    y += addr.length * 3.3;
  }
  if (settings.phone) {
    doc.text(`Tel: ${settings.phone}`, w / 2, y, { align: 'center' });
    y += 3.5;
  }
  if (settings.gstin) {
    doc.text(`GSTIN: ${settings.gstin}`, w / 2, y, { align: 'center' });
    y += 3.5;
  }

  const dashed = () => {
    doc.text('------------------------------------------', w / 2, y, { align: 'center' });
    y += 3.6;
  };

  dashed();
  doc.setFont('courier', 'bold');
  doc.text(`BILL: ${invoice.invoiceNumber}`, m, y);
  y += 3.5;
  doc.setFont('courier', 'normal');
  doc.text(formatDateTime(invoice.invoiceDate), m, y);
  y += 3.5;
  if (invoice.customerName) {
    doc.text(`Cust: ${invoice.customerName}`, m, y);
    y += 3.5;
  }
  if (invoice.vehicleReg) {
    doc.text(`Veh : ${invoice.vehicleReg} ${invoice.vehicleModel}`.slice(0, 38), m, y);
    y += 3.5;
  }
  dashed();

  doc.setFont('courier', 'bold');
  doc.text('ITEM', m, y);
  doc.text('QTY', 47, y, { align: 'right' });
  doc.text('AMT', w - m, y, { align: 'right' });
  y += 3.5;
  dashed();

  doc.setFont('courier', 'normal');
  for (const it of invoice.items) {
    const nameLines = doc.splitTextToSize(it.name, 36);
    doc.text(nameLines, m, y);
    doc.text(String(it.qty), 47, y, { align: 'right' });
    doc.text(pdfMoneyShort(it.qty * it.unitPrice), w - m, y, { align: 'right' });
    y += Math.max(4, nameLines.length * 3.4);
  }
  dashed();

  if (invoice.discountAmount > 0) {
    doc.text('Discount', m, y);
    doc.text(`-${pdfMoneyShort(invoice.discountAmount)}`, w - m, y, { align: 'right' });
    y += 3.8;
  }
  if (invoice.taxEnabled && invoice.taxAmount > 0) {
    doc.text(`Tax ${invoice.taxRate}%`, m, y);
    doc.text(pdfMoneyShort(invoice.taxAmount), w - m, y, { align: 'right' });
    y += 3.8;
  }
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL', m, y);
  doc.text(pdfMoneyShort(invoice.grandTotal), w - m, y, { align: 'right' });
  y += 4.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Paid (${invoice.paymentMethod})`, m, y);
  doc.text(pdfMoneyShort(invoice.amountPaid), w - m, y, { align: 'right' });
  y += 3.8;
  if (invoice.balanceDue > 0) {
    doc.setFont('courier', 'bold');
    doc.text('BALANCE DUE', m, y);
    doc.text(pdfMoneyShort(invoice.balanceDue), w - m, y, { align: 'right' });
    y += 4;
  }
  dashed();

  if (qrDataUrl) {
    try {
      doc.addImage(qrDataUrl, w / 2 - 12, y, 24, 24);
      y += 27;
      doc.setFontSize(7);
      doc.text('UPI SCAN TO PAY', w / 2, y, { align: 'center' });
      y += 4;
    } catch {
      // ignore
    }
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  const footLines = doc.splitTextToSize(settings.footerMessage || 'Thank you!', w - m * 2);
  doc.text(footLines, w / 2, y, { align: 'center' });

  return doc;
}

export async function downloadInvoicePdf(
  invoice: Invoice,
  settings: ShopSettings,
  formatOverride?: PdfFormat,
): Promise<void> {
  const doc = await buildInvoicePdfDoc(invoice, settings, formatOverride);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export async function shareInvoicePdf(
  invoice: Invoice,
  settings: ShopSettings,
  formatOverride?: PdfFormat,
): Promise<'shared' | 'downloaded'> {
  const doc = await buildInvoicePdfDoc(invoice, settings, formatOverride);
  const blob = doc.output('blob');
  const file = new File([blob], `${invoice.invoiceNumber}.pdf`, { type: 'application/pdf' });

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        title: `Invoice ${invoice.invoiceNumber}`,
        text: `${settings.shopName} invoice ${invoice.invoiceNumber} for ${invoice.customerName || 'Customer'} - Total Rs. ${invoice.grandTotal}`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'shared';
    }
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
  return 'downloaded';
}

export async function printInvoicePdf(
  invoice: Invoice,
  settings: ShopSettings,
  formatOverride?: PdfFormat,
): Promise<void> {
  const doc = await buildInvoicePdfDoc(invoice, settings, formatOverride);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Fallback download if iframe print is blocked
      doc.save(`${invoice.invoiceNumber}.pdf`);
    }
    setTimeout(() => {
      document.body.removeChild(iframe);
      URL.revokeObjectURL(url);
    }, 60_000);
  };
}

export function exportReportCsv(invoices: Invoice[]): void {
  const header = [
    'Invoice No',
    'Date',
    'Customer',
    'Phone',
    'Vehicle Reg',
    'Products Subtotal',
    'Service Subtotal',
    'Discount',
    'Tax',
    'Grand Total',
    'Amount Paid',
    'Balance Due',
    'Payment Method',
    'Status',
  ];
  const rows = invoices.map((inv) =>
    [
      inv.invoiceNumber,
      formatDateTime(inv.invoiceDate),
      inv.customerName || 'Walk-in',
      inv.customerPhone,
      inv.vehicleReg,
      inv.productSubtotal,
      inv.serviceSubtotal,
      inv.discountAmount,
      inv.taxAmount,
      inv.grandTotal,
      inv.amountPaid,
      inv.balanceDue,
      inv.paymentMethod,
      inv.paymentStatus,
    ]
      .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
      .join(','),
  );
  const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mazer-sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
