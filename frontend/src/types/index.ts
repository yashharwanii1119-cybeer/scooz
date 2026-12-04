export type Role = 'ADMIN' | 'STAFF';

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
  createdBy?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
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
    activeTeamMembers: number;
    totalTeamMembers: number;
    adminCount: number;
  };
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
  team: ExportPreviewDataset;
}
