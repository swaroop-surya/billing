import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Invoice, Product, ShopSettings } from '../types';
import { formatINR, isSameLocalDay } from '../lib/format';
import { exportReportCsv } from '../lib/pdfGenerator';

interface ReportsViewProps {
  invoices: Invoice[];
  products: Product[];
  settings: ShopSettings;
}

type RangeKey = 'today' | 'week' | 'month' | 'all';

export const ReportsView: React.FC<ReportsViewProps> = ({ invoices, products, settings }) => {
  const [range, setRange] = useState<RangeKey>('month');

  const rangedInvoices = useMemo(() => {
    const now = new Date();
    return invoices.filter((inv) => {
      if (range === 'all') return true;
      if (range === 'today') return isSameLocalDay(inv.invoiceDate, now);
      const d = new Date(inv.invoiceDate);
      const diffDays = (now.getTime() - d.getTime()) / (1000 * 3600 * 24);
      if (range === 'week') return diffDays <= 7;
      return diffDays <= 30;
    });
  }, [invoices, range]);

  const stats = useMemo(() => {
    let totalSales = 0;
    let productRev = 0;
    let serviceRev = 0;
    let productCost = 0;
    let pending = 0;

    const prodMap = new Map<string, { name: string; qty: number; rev: number }>();
    const srvMap = new Map<string, { name: string; qty: number; rev: number }>();

    for (const inv of rangedInvoices) {
      totalSales += inv.grandTotal;
      productRev += inv.productSubtotal;
      serviceRev += inv.serviceSubtotal;
      pending += Math.max(0, inv.balanceDue);
      for (const it of inv.items) {
        const amt = it.qty * it.unitPrice;
        if (it.itemType === 'product') {
          productCost += it.qty * (it.purchaseCost || 0);
          const cur = prodMap.get(it.name) || { name: it.name, qty: 0, rev: 0 };
          cur.qty += it.qty;
          cur.rev += amt;
          prodMap.set(it.name, cur);
        } else {
          const cur = srvMap.get(it.name) || { name: it.name, qty: 0, rev: 0 };
          cur.qty += it.qty;
          cur.rev += amt;
          srvMap.set(it.name, cur);
        }
      }
    }

    const grossProfit = Math.max(0, productRev - productCost) + serviceRev;
    const inventoryValue = products
      .filter((p) => !p.isArchived)
      .reduce((s, p) => s + p.stock * p.purchasePrice, 0);

    return {
      totalSales,
      productRev,
      serviceRev,
      grossProfit,
      pending,
      inventoryValue,
      topProducts: [...prodMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
      topServices: [...srvMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    };
  }, [rangedInvoices, products]);

  const dailyChartData = useMemo(() => {
    const map = new Map<string, { day: string; Products: number; Services: number }>();
    const days = range === 'today' ? 1 : range === 'week' ? 7 : 10;
    const now = new Date();
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      map.set(key, { day: label, Products: 0, Services: 0 });
    }
    for (const inv of rangedInvoices) {
      const key = inv.invoiceDate.slice(0, 10);
      const bucket = map.get(key);
      if (bucket) {
        bucket.Products += inv.productSubtotal;
        bucket.Services += inv.serviceSubtotal;
      }
    }
    return [...map.values()];
  }, [rangedInvoices, range]);

  const exportSummaryPdf = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`${settings.shopName} — Sales & Profit Report`, 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Range: ${range.toUpperCase()} · Invoices: ${rangedInvoices.length}`, 14, 25);
    doc.text(
      `Total Sales: Rs. ${stats.totalSales.toFixed(0)}   |   Product Rev: Rs. ${stats.productRev.toFixed(
        0,
      )}   |   Service Rev: Rs. ${stats.serviceRev.toFixed(0)}`,
      14,
      32,
    );
    doc.text(
      `Estimated Gross Profit: Rs. ${stats.grossProfit.toFixed(0)}   |   Pending: Rs. ${stats.pending.toFixed(
        0,
      )}   |   Stock Value: Rs. ${stats.inventoryValue.toFixed(0)}`,
      14,
      38,
    );

    autoTable(doc, {
      startY: 45,
      head: [['Invoice', 'Date', 'Customer', 'Vehicle', 'Total', 'Balance', 'Status']],
      body: rangedInvoices.map((inv) => [
        inv.invoiceNumber,
        inv.invoiceDate.slice(0, 10),
        inv.customerName || 'Walk-in',
        inv.vehicleReg || '—',
        `Rs. ${inv.grandTotal}`,
        `Rs. ${inv.balanceDue}`,
        inv.paymentStatus,
      ]),
      headStyles: { fillColor: [17, 24, 39] },
      styles: { fontSize: 8 },
    });

    doc.save(`mazer-report-${range}-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Sales &amp; Profit Reports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gross profit uses purchase cost recorded at time of sale
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportReportCsv(rangedInvoices)}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> CSV
          </button>
          <button
            onClick={exportSummaryPdf}
            className="min-h-[40px] px-3 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> PDF Report
          </button>
        </div>
      </div>

      {/* Range Selector */}
      <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {([
          { id: 'today', label: 'Daily' },
          { id: 'week', label: '7 Days' },
          { id: 'month', label: '30 Days' },
          { id: 'all', label: 'All Time' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setRange(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              range === tab.id ? 'bg-[#111827] dark:bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Total Sales</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatINR(stats.totalSales)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Estimated Gross Profit</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">{formatINR(stats.grossProfit)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Product Revenue</p>
          <p className="mt-1 text-2xl font-bold text-[#2563EB] tabular-nums">{formatINR(stats.productRev)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Service Revenue</p>
          <p className="mt-1 text-2xl font-bold text-[#F97316] tabular-nums">{formatINR(stats.serviceRev)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Pending Payments</p>
          <p className="mt-1 text-2xl font-bold text-[#DC2626] tabular-nums">{formatINR(stats.pending)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Inventory Value (Cost)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatINR(stats.inventoryValue)}</p>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Product vs Service Revenue</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={48} />
              <Tooltip
                formatter={(val: unknown) => formatINR(Number(val) || 0)}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Products" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Services" fill="#F97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Products & Popular Services */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-bold text-sm">
            Most Sold Products
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.topProducts.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 text-center">No product sales in this period.</p>
            ) : (
              stats.topProducts.map((item) => (
                <div key={item.name} className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="tabular-nums text-xs text-slate-500 shrink-0 ml-2">
                    {item.qty} sold · <strong className="text-slate-900 dark:text-white">{formatINR(item.rev)}</strong>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-bold text-sm">
            Most Popular Services
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.topServices.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 text-center">No services billed in this period.</p>
            ) : (
              stats.topServices.map((item) => (
                <div key={item.name} className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="tabular-nums text-xs text-slate-500 shrink-0 ml-2">
                    {item.qty} jobs · <strong className="text-slate-900 dark:text-white">{formatINR(item.rev)}</strong>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
