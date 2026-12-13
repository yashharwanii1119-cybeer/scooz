export type Role = 'ADMIN' | 'STAFF';

export type AdminName = 'Honey' | 'Akash';

export type LeadStatus = 'NEW' | 'IN_PROGRESS' | 'CONVERTED' | 'CLOSED';

export type AccountEntryType = 'REVENUE' | 'EXPENSE';

export type PaymentMode =
  | 'BANK_TRANSFER'
  | 'UPI'
  | 'CASH'
  | 'NEFT_RTGS'
  | 'CHEQUE'
  | 'CARD'
  | 'OTHER';

export type LabourPaymentType =
  | 'ADVANCE'
  | 'SALARY'
  | 'DAILY_WAGE'
  | 'PIECE_RATE'
  | 'BONUS'
  | 'DEDUCTION';

export type LabourPaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER';

export type PurchasePaymentStatus = 'PAID' | 'PENDING' | 'PARTIAL';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  active: boolean;
  createdAt?: string;
  _count?: {
    assignedLeads: number;
  };
}

export interface Lead {
  id: string;
  leadCode: string;
  customerName: string;
  contactInfo: string;
  requirement: string;
  source: string;
  status: LeadStatus;
  enquiryDate: string;
  notes?: string | null;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
  createdBy?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountEntry {
  id: string;
  entryCode: string;
  type: AccountEntryType;
  amount: number;
  category: string;
  description: string;
  reference?: string | null;
  paymentMode: PaymentMode;
  entryDate: string;
  recordedBy?: string | null;
  createdBy?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Worker {
  id: string;
  name: string;
  roleOrWorkType: string;
  phone?: string | null;
  rateType: string;
  baseRate: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  stats?: {
    paymentCount: number;
    totalPaid: number;
    totalAdvances: number;
    totalDeductions: number;
    advanceBalance: number;
  };
}

export interface LabourPayment {
  id: string;
  paymentCode: string;
  workerId?: string | null;
  workerName: string;
  roleOrWorkType: string;
  paymentType: LabourPaymentType;
  amount: number;
  paymentMode: LabourPaymentMode;
  paymentDate: string;
  notes?: string | null;
  recordedBy: string;
  worker?: {
    id: string;
    name: string;
    roleOrWorkType: string;
    phone?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerPaymentBreakdown {
  workerName: string;
  roleOrWorkType: string;
  totalWages: number;
  totalAdvances: number;
  totalDeductions: number;
  netPaid: number;
  pendingBalance: number;
  paymentCount: number;
}

export interface RawMaterial {
  id: string;
  materialCode: string;
  materialName: string;
  category: string;
  unit: string;
  supplierName: string;
  supplierContact?: string | null;
  unitCost: number;
  totalPurchased: number;
  totalUsed: number;
  currentStock: number;
  lowStockThreshold: number;
  stockValue: number;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockInward {
  id: string;
  inwardCode: string;
  materialId: string;
  supplierName: string;
  supplierContact?: string | null;
  billNumber?: string | null;
  quantityPurchased: number;
  unitCost: number;
  totalCost: number;
  purchaseDate: string;
  paymentStatus: PurchasePaymentStatus;
  notes?: string | null;
  recordedBy: string;
  material: {
    id: string;
    materialCode: string;
    materialName: string;
    unit: string;
  };
  createdAt: string;
}

export interface StockUsage {
  id: string;
  usageCode: string;
  materialId: string;
  quantityUsed: number;
  usedFor: string;
  workerId?: string | null;
  usedByWorker?: string | null;
  remainingAfter: number;
  usageDate: string;
  notes?: string | null;
  recordedBy: string;
  material: {
    id: string;
    materialCode: string;
    materialName: string;
    unit: string;
  };
  worker?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    role: Role;
  } | null;
}

export interface DashboardStatsResponse {
  success: boolean;
  kpis: {
    totalLeads: number;
    newLeads: number;
    inProgressLeads: number;
    convertedLeads: number;
    closedLeads: number;
    activePendingEnquiries: number;
    conversionRate: number;
    totalRevenue: number;
    totalExpenses: number;
    netBalance: number;
    totalEntries: number;
    totalLabourPaid: number;
    totalLabourAdvances: number;
    labourPaymentCount: number;
    activeWorkersCount: number;
    totalStockValue: number;
    lowStockCount: number;
    totalMaterialsCount: number;
  };
  lowStockMaterials: {
    id: string;
    materialCode: string;
    materialName: string;
    unit: string;
    supplierName: string;
    currentStock: number;
    lowStockThreshold: number;
  }[];
  charts: {
    monthlyTrend: {
      month: string;
      revenue: number;
      expenses: number;
      enquiries: number;
    }[];
    leadStatusBreakdown: {
      status: LeadStatus;
      label: string;
      count: number;
      color: string;
    }[];
  };
  recentActivity: ActivityLog[];
  recentLeads: Lead[];
}

export interface ExportPreviewDataset {
  rowCount: number;
  columns: string[];
  sampleRows: (string | number)[][];
}

export interface ExportPreviewResponse {
  success: boolean;
  leads: ExportPreviewDataset;
  accounts: ExportPreviewDataset;
  labourPayments: ExportPreviewDataset;
  materialsStock: ExportPreviewDataset;
  materialsPurchases: ExportPreviewDataset;
  materialsUsage: ExportPreviewDataset;
}
