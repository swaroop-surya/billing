import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Customer, Invoice, Product, ServiceItem, ShopSettings, StockMovement } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function sanitizeFirestoreId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120) || 'item_1';
}

export async function pushShopSettings(uid: string, settings: ShopSettings): Promise<void> {
  const path = `shops/${uid}`;
  const ref = doc(db, path);
  try {
    const snap = await getDoc(ref);
    const payload = stripUndefined({
      ownerId: uid,
      shopName: (settings.shopName || 'Mazer Auto Works').slice(0, 120),
      address: (settings.address || '').slice(0, 400),
      phone: (settings.phone || '').slice(0, 30),
      whatsapp: (settings.whatsapp || '').slice(0, 30),
      gstin: (settings.gstin || '').slice(0, 20),
      upiId: (settings.upiId || '').slice(0, 100),
      invoicePrefix: (settings.invoicePrefix || 'MZ').slice(0, 12),
      footerMessage: (settings.footerMessage || '').slice(0, 300),
      currency: 'INR',
      taxEnabled: Boolean(settings.taxEnabled),
      defaultTaxRate: Math.max(0, Math.min(100, Number(settings.defaultTaxRate) || 0)),
      defaultDiscount: Math.max(0, Number(settings.defaultDiscount) || 0),
      theme: settings.theme,
      pdfFormat: settings.pdfFormat,
      nextInvoiceSeq: Math.max(1, Number(settings.nextInvoiceSeq) || 1),
      logoDataUrl: settings.logoDataUrl ? settings.logoDataUrl.slice(0, 199000) : '',
      upiQrDataUrl: settings.upiQrDataUrl ? settings.upiQrDataUrl.slice(0, 199000) : '',
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      delete payload.ownerId;
      delete payload.currency;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushProduct(uid: string, product: Product, isNew = false): Promise<void> {
  const id = sanitizeFirestoreId(product.id);
  const path = `shops/${uid}/products/${id}`;
  const ref = doc(db, path);
  try {
    const base = stripUndefined({
      ownerId: uid,
      name: product.name.slice(0, 140),
      barcode: (product.barcode || '').slice(0, 64),
      sku: (product.sku || 'SKU').slice(0, 40),
      category: (product.category || 'Other').slice(0, 60),
      brand: (product.brand || '').slice(0, 80),
      purchasePrice: Math.max(0, Number(product.purchasePrice) || 0),
      sellingPrice: Math.max(0, Number(product.sellingPrice) || 0),
      stock: Math.max(0, Number(product.stock) || 0),
      minStock: Math.max(0, Number(product.minStock) || 0),
      hsnCode: (product.hsnCode || '').slice(0, 20),
      gstRate: Math.max(0, Math.min(100, Number(product.gstRate) || 0)),
      isFavorite: Boolean(product.isFavorite),
      isArchived: Boolean(product.isArchived),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        delete base.ownerId;
        await updateDoc(ref, base);
      } else {
        await setDoc(ref, { ...base, createdAt: serverTimestamp() });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeProductCloud(uid: string, productId: string): Promise<void> {
  const path = `shops/${uid}/products/${sanitizeFirestoreId(productId)}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function pushService(uid: string, service: ServiceItem): Promise<void> {
  const id = sanitizeFirestoreId(service.id);
  const path = `shops/${uid}/services/${id}`;
  const ref = doc(db, path);
  try {
    const base = {
      ownerId: uid,
      name: service.name.slice(0, 140),
      defaultPrice: Math.max(0, Number(service.defaultPrice) || 0),
      category: (service.category || 'General Maintenance').slice(0, 60),
      description: (service.description || '').slice(0, 300),
      isFavorite: Boolean(service.isFavorite),
      isArchived: Boolean(service.isArchived),
      updatedAt: serverTimestamp(),
    };
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignore, ...upd } = base;
      void _ignore;
      await updateDoc(ref, upd);
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeServiceCloud(uid: string, serviceId: string): Promise<void> {
  const path = `shops/${uid}/services/${sanitizeFirestoreId(serviceId)}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function pushCustomer(uid: string, customer: Customer): Promise<void> {
  const id = sanitizeFirestoreId(customer.id);
  const path = `shops/${uid}/customers/${id}`;
  const ref = doc(db, path);
  try {
    const base = {
      ownerId: uid,
      name: customer.name.slice(0, 120),
      phone: (customer.phone || '').slice(0, 24),
      vehicles: (customer.vehicles || []).slice(0, 20),
      totalSpent: Math.max(0, Number(customer.totalSpent) || 0),
      outstandingBalance: Math.max(0, Number(customer.outstandingBalance) || 0),
      visitCount: Math.max(0, Number(customer.visitCount) || 0),
      lastVisit: (customer.lastVisit || '').slice(0, 40),
      notes: (customer.notes || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignore, ...upd } = base;
      void _ignore;
      await updateDoc(ref, upd);
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushInvoiceCreate(uid: string, invoice: Invoice): Promise<void> {
  const id = sanitizeFirestoreId(invoice.id);
  const path = `shops/${uid}/invoices/${id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      invoiceNumber: invoice.invoiceNumber.slice(0, 40),
      invoiceDate: invoice.invoiceDate.slice(0, 40),
      customerId: (invoice.customerId || '').slice(0, 128),
      customerName: (invoice.customerName || '').slice(0, 120),
      customerPhone: (invoice.customerPhone || '').slice(0, 24),
      vehicleReg: (invoice.vehicleReg || '').slice(0, 30),
      vehicleType: (invoice.vehicleType || '').slice(0, 40),
      vehicleModel: (invoice.vehicleModel || '').slice(0, 80),
      notes: (invoice.notes || '').slice(0, 500),
      items: invoice.items.slice(0, 100),
      productSubtotal: Math.max(0, Number(invoice.productSubtotal) || 0),
      serviceSubtotal: Math.max(0, Number(invoice.serviceSubtotal) || 0),
      additionalCharges: Math.max(0, Number(invoice.additionalCharges) || 0),
      discountType: invoice.discountType,
      discountValue: Math.max(0, Number(invoice.discountValue) || 0),
      discountAmount: Math.max(0, Number(invoice.discountAmount) || 0),
      taxEnabled: Boolean(invoice.taxEnabled),
      taxRate: Math.max(0, Math.min(100, Number(invoice.taxRate) || 0)),
      taxAmount: Math.max(0, Number(invoice.taxAmount) || 0),
      roundOff: Number(invoice.roundOff) || 0,
      grandTotal: Math.max(0, Number(invoice.grandTotal) || 0),
      amountPaid: Math.max(0, Number(invoice.amountPaid) || 0),
      balanceDue: Math.max(0, Number(invoice.balanceDue) || 0),
      paymentMethod: invoice.paymentMethod,
      paymentStatus: invoice.paymentStatus,
      payments: invoice.payments.slice(0, 50),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pushInvoicePaymentUpdate(uid: string, invoice: Invoice): Promise<void> {
  const id = sanitizeFirestoreId(invoice.id);
  const path = `shops/${uid}/invoices/${id}`;
  try {
    await updateDoc(doc(db, path), {
      amountPaid: Math.max(0, Number(invoice.amountPaid) || 0),
      balanceDue: Math.max(0, Number(invoice.balanceDue) || 0),
      paymentMethod: invoice.paymentMethod,
      paymentStatus: invoice.paymentStatus,
      payments: invoice.payments.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushStockMovement(uid: string, movement: StockMovement): Promise<void> {
  const id = sanitizeFirestoreId(movement.id);
  const path = `shops/${uid}/stockMovements/${id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      productId: sanitizeFirestoreId(movement.productId),
      productName: movement.productName.slice(0, 140),
      type: movement.type,
      quantityDelta: Number(movement.quantityDelta) || 0,
      referenceInvoice: (movement.referenceInvoice || '').slice(0, 40),
      note: (movement.note || '').slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pullShopData(uid: string): Promise<{
  exists: boolean;
  settings?: Partial<ShopSettings>;
  products: Product[];
  services: ServiceItem[];
  customers: Customer[];
  invoices: Invoice[];
  movements: StockMovement[];
}> {
  try {
    const shopSnap = await getDoc(doc(db, `shops/${uid}`));
    if (!shopSnap.exists()) {
      return { exists: false, products: [], services: [], customers: [], invoices: [], movements: [] };
    }

    const [pSnap, sSnap, cSnap, iSnap, mSnap] = await Promise.all([
      getDocs(query(collection(db, `shops/${uid}/products`), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, `shops/${uid}/services`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `shops/${uid}/customers`), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, `shops/${uid}/invoices`), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, `shops/${uid}/stockMovements`), where('ownerId', '==', uid), limit(200))),
    ]);

    const settingsRaw = shopSnap.data();
    return {
      exists: true,
      settings: {
        shopName: settingsRaw.shopName,
        address: settingsRaw.address || '',
        phone: settingsRaw.phone || '',
        whatsapp: settingsRaw.whatsapp || '',
        gstin: settingsRaw.gstin || '',
        upiId: settingsRaw.upiId || '',
        invoicePrefix: settingsRaw.invoicePrefix || 'MZ',
        footerMessage: settingsRaw.footerMessage || '',
        currency: 'INR',
        taxEnabled: Boolean(settingsRaw.taxEnabled),
        defaultTaxRate: Number(settingsRaw.defaultTaxRate ?? 18),
        defaultDiscount: Number(settingsRaw.defaultDiscount ?? 0),
        theme: settingsRaw.theme || 'light',
        pdfFormat: settingsRaw.pdfFormat || 'a4',
        nextInvoiceSeq: Number(settingsRaw.nextInvoiceSeq ?? 1),
        logoDataUrl: settingsRaw.logoDataUrl || undefined,
        upiQrDataUrl: settingsRaw.upiQrDataUrl || undefined,
      },
      products: pSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name,
          barcode: data.barcode || '',
          sku: data.sku,
          category: data.category,
          brand: data.brand || '',
          purchasePrice: Number(data.purchasePrice || 0),
          sellingPrice: Number(data.sellingPrice || 0),
          stock: Number(data.stock || 0),
          minStock: Number(data.minStock || 0),
          hsnCode: data.hsnCode || '',
          gstRate: Number(data.gstRate || 0),
          isFavorite: Boolean(data.isFavorite),
          isArchived: Boolean(data.isArchived),
          updatedAt: new Date().toISOString(),
        };
      }),
      services: sSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name,
          defaultPrice: Number(data.defaultPrice || 0),
          category: data.category,
          description: data.description || '',
          isFavorite: Boolean(data.isFavorite),
          isArchived: Boolean(data.isArchived),
          updatedAt: new Date().toISOString(),
        };
      }),
      customers: cSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name,
          phone: data.phone || '',
          vehicles: Array.isArray(data.vehicles) ? data.vehicles : [],
          totalSpent: Number(data.totalSpent || 0),
          outstandingBalance: Number(data.outstandingBalance || 0),
          visitCount: Number(data.visitCount || 0),
          lastVisit: data.lastVisit || '',
          notes: data.notes || '',
        };
      }),
      invoices: iSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          invoiceNumber: data.invoiceNumber,
          invoiceDate: data.invoiceDate,
          customerId: data.customerId || undefined,
          customerName: data.customerName || '',
          customerPhone: data.customerPhone || '',
          vehicleReg: data.vehicleReg || '',
          vehicleType: data.vehicleType || '',
          vehicleModel: data.vehicleModel || '',
          notes: data.notes || '',
          items: Array.isArray(data.items) ? data.items : [],
          productSubtotal: Number(data.productSubtotal || 0),
          serviceSubtotal: Number(data.serviceSubtotal || 0),
          additionalCharges: Number(data.additionalCharges || 0),
          discountType: data.discountType || 'fixed',
          discountValue: Number(data.discountValue || 0),
          discountAmount: Number(data.discountAmount || 0),
          taxEnabled: Boolean(data.taxEnabled),
          taxRate: Number(data.taxRate || 0),
          taxAmount: Number(data.taxAmount || 0),
          roundOff: Number(data.roundOff || 0),
          grandTotal: Number(data.grandTotal || 0),
          amountPaid: Number(data.amountPaid || 0),
          balanceDue: Number(data.balanceDue || 0),
          paymentMethod: data.paymentMethod,
          paymentStatus: data.paymentStatus,
          payments: Array.isArray(data.payments) ? data.payments : [],
          pendingSync: false,
        };
      }),
      movements: mSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          productId: data.productId,
          productName: data.productName,
          type: data.type,
          quantityDelta: Number(data.quantityDelta || 0),
          referenceInvoice: data.referenceInvoice || '',
          note: data.note || '',
          createdAt: new Date().toISOString(),
        };
      }),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `shops/${uid}`);
  }
}

export async function seedCloudWorkspace(
  uid: string,
  settings: ShopSettings,
  products: Product[],
  services: ServiceItem[],
  customers: Customer[],
  invoices: Invoice[],
): Promise<void> {
  const path = `shops/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, path), {
      ownerId: uid,
      shopName: settings.shopName,
      address: settings.address,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      gstin: settings.gstin,
      upiId: settings.upiId,
      invoicePrefix: settings.invoicePrefix,
      footerMessage: settings.footerMessage,
      currency: 'INR',
      taxEnabled: settings.taxEnabled,
      defaultTaxRate: settings.defaultTaxRate,
      defaultDiscount: settings.defaultDiscount,
      theme: settings.theme,
      pdfFormat: settings.pdfFormat,
      nextInvoiceSeq: settings.nextInvoiceSeq,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const p of products.slice(0, 50)) {
      batch.set(doc(db, `shops/${uid}/products/${sanitizeFirestoreId(p.id)}`), {
        ownerId: uid,
        name: p.name.slice(0, 140),
        barcode: p.barcode || '',
        sku: p.sku,
        category: p.category,
        brand: p.brand || '',
        purchasePrice: Math.max(0, p.purchasePrice),
        sellingPrice: Math.max(0, p.sellingPrice),
        stock: Math.max(0, p.stock),
        minStock: Math.max(0, p.minStock),
        hsnCode: p.hsnCode || '',
        gstRate: p.gstRate || 0,
        isFavorite: p.isFavorite,
        isArchived: p.isArchived,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const s of services.slice(0, 50)) {
      batch.set(doc(db, `shops/${uid}/services/${sanitizeFirestoreId(s.id)}`), {
        ownerId: uid,
        name: s.name.slice(0, 140),
        defaultPrice: Math.max(0, s.defaultPrice),
        category: s.category,
        description: s.description || '',
        isFavorite: s.isFavorite,
        isArchived: s.isArchived,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const c of customers.slice(0, 20)) {
      batch.set(doc(db, `shops/${uid}/customers/${sanitizeFirestoreId(c.id)}`), {
        ownerId: uid,
        name: c.name.slice(0, 120),
        phone: c.phone || '',
        vehicles: c.vehicles.slice(0, 20),
        totalSpent: Math.max(0, c.totalSpent),
        outstandingBalance: Math.max(0, c.outstandingBalance),
        visitCount: Math.max(0, c.visitCount),
        lastVisit: c.lastVisit || '',
        notes: c.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const inv of invoices.slice(0, 20)) {
      batch.set(doc(db, `shops/${uid}/invoices/${sanitizeFirestoreId(inv.id)}`), {
        ownerId: uid,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        customerId: inv.customerId || '',
        customerName: inv.customerName || '',
        customerPhone: inv.customerPhone || '',
        vehicleReg: inv.vehicleReg || '',
        vehicleType: inv.vehicleType || '',
        vehicleModel: inv.vehicleModel || '',
        notes: inv.notes || '',
        items: inv.items.slice(0, 100),
        productSubtotal: inv.productSubtotal,
        serviceSubtotal: inv.serviceSubtotal,
        additionalCharges: inv.additionalCharges,
        discountType: inv.discountType,
        discountValue: inv.discountValue,
        discountAmount: inv.discountAmount,
        taxEnabled: inv.taxEnabled,
        taxRate: inv.taxRate,
        taxAmount: inv.taxAmount,
        roundOff: inv.roundOff,
        grandTotal: inv.grandTotal,
        amountPaid: inv.amountPaid,
        balanceDue: inv.balanceDue,
        paymentMethod: inv.paymentMethod,
        paymentStatus: inv.paymentStatus,
        payments: inv.payments.slice(0, 50),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
