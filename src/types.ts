export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Credit / Pending';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';
export type PdfFormat = 'a4' | 'mobile' | 'thermal80';
export type AppTheme = 'light' | 'dark' | 'system';
export type DiscountType = 'fixed' | 'percent';
export type StockMovementType = 'sale' | 'restock' | 'adjustment' | 'import';

export const PRODUCT_CATEGORIES = [
  'Engine Oil',
  'Gear Oil',
  'Brake Fluid',
  'Coolant',
  'Oil Filters',
  'Air Filters',
  'Spark Plugs',
  'Brake Pads',
  'Bearings',
  'Chains',
  'Sprockets',
  'Tyres',
  'Tubes',
  'Batteries',
  'Bulbs',
  'Nuts and Bolts',
  'Lubricants',
  'Cleaning Products',
  'Spare Parts',
  'Other',
] as const;

export const SERVICE_CATEGORIES = [
  'Wash & Clean',
  'General Maintenance',
  'Engine & Oil',
  'Brakes & Clutch',
  'Chain & Drive',
  'Tyres & Wheels',
  'Electrical & Battery',
  'Labour & Pickup',
] as const;

export const VEHICLE_TYPES = [
  'Two-Wheeler (Bike)',
  'Scooter',
  'Car / Hatchback',
  'SUV / MUV',
  'Three-Wheeler',
  'Commercial',
  'Other',
] as const;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Credit / Pending',
];

export interface ShopSettings {
  shopName: string;
  address: string;
  phone: string;
  whatsapp: string;
  gstin: string;
  upiId: string;
  invoicePrefix: string;
  footerMessage: string;
  currency: 'INR';
  taxEnabled: boolean;
  defaultTaxRate: number;
  defaultDiscount: number;
  theme: AppTheme;
  pdfFormat: PdfFormat;
  nextInvoiceSeq: number;
  logoDataUrl?: string;
  upiQrDataUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  barcode: string;
  sku: string;
  category: string;
  brand: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  hsnCode?: string;
  gstRate?: number;
  imageUrl?: string;
  isFavorite: boolean;
  isArchived: boolean;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  defaultPrice: number;
  category: string;
  description: string;
  isFavorite: boolean;
  isArchived: boolean;
  updatedAt: string;
}

export interface Vehicle {
  regNumber: string;
  type: string;
  model: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  vehicles: Vehicle[];
  totalSpent: number;
  outstandingBalance: number;
  visitCount: number;
  lastVisit: string;
  notes: string;
}

export interface CartItem {
  lineId: string;
  itemType: 'product' | 'service';
  refId?: string;
  name: string;
  qty: number;
  unitPrice: number;
  originalPrice: number;
  purchaseCost: number;
  gstRate: number;
  hsnCode?: string;
  barcode?: string;
  availableStock?: number;
  isCustom?: boolean;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  note?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  vehicleReg: string;
  vehicleType: string;
  vehicleModel: string;
  notes: string;
  items: CartItem[];
  productSubtotal: number;
  serviceSubtotal: number;
  additionalCharges: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  payments: PaymentRecord[];
  pendingSync?: boolean;
}

export interface DraftBill {
  id: string;
  label: string;
  savedAt: string;
  customerName: string;
  customerPhone: string;
  vehicleReg: string;
  vehicleType: string;
  vehicleModel: string;
  notes: string;
  items: CartItem[];
  additionalCharges: number;
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  roundEnabled: boolean;
  paymentMethod: PaymentMethod;
  amountReceived: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityDelta: number;
  referenceInvoice?: string;
  note?: string;
  createdAt: string;
}

export interface BillingTotals {
  productSubtotal: number;
  serviceSubtotal: number;
  grossSubtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  rawTotal: number;
  roundOff: number;
  grandTotal: number;
}

export type AppTab = 'home' | 'billing' | 'inventory' | 'history' | 'more';
export type MoreSection = 'customers' | 'services' | 'reports' | 'settings' | 'alerts' | 'movements';
