const rawEnvUrl = (
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined)
)?.trim();

const normalizedOrigin = rawEnvUrl
  ? /^https?:\/\//i.test(rawEnvUrl)
    ? rawEnvUrl.replace(/\/+$/, '')
    : `https://${rawEnvUrl.replace(/\/+$/, '')}`
  : typeof window !== 'undefined' && window.location.hostname.endsWith('.onrender.com')
    ? 'https://footflow-api.onrender.com'
    : '';

const API_BASE = normalizedOrigin
  ? normalizedOrigin.endsWith('/api')
    ? normalizedOrigin
    : `${normalizedOrigin}/api`
  : '/api';

export const TOKEN_KEY = 'footflow_token';
export const ACTIVE_ADMIN_KEY = 'scooz_active_admin';

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function request<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const errorMsg =
      (isJson && (data.message || data.error)) || `Request failed with status ${response.status}`;
    throw new ApiError(errorMsg, response.status, data);
  }

  return data;
}

function buildQuery(params?: Record<string, string>) {
  if (!params) return '';
  const clean: Record<string, string> = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') clean[k] = v;
  });
  const q = new URLSearchParams(clean).toString();
  return q ? `?${q}` : '';
}

async function downloadCsv(
  endpoint: string,
  defaultFilename: string,
  params?: Record<string, string>
) {
  const token = localStorage.getItem(TOKEN_KEY);
  const q = buildQuery(params);
  const response = await fetch(`${API_BASE}${endpoint}${q}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    const errText = await response.text();
    let msg = `Export failed (${response.status})`;
    try {
      const parsed = JSON.parse(errText);
      msg = parsed.message || msg;
    } catch {
      // ignore non-json
    }
    throw new ApiError(msg, response.status);
  }

  const disposition = response.headers.get('content-disposition');
  let filename = defaultFilename;
  if (disposition) {
    const match = disposition.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) filename = match[1];
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}

export const api = {
  // Auth
  login: (credentials: { email: string; password: string }) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  getMe: () => request('/auth/me'),

  // Dashboard
  getDashboardStats: (params?: Record<string, string>) =>
    request(`/dashboard/stats${buildQuery(params)}`),

  // Leads
  getLeads: (params?: Record<string, string>) =>
    request(`/leads${buildQuery(params)}`),
  createLead: (data: any) =>
    request('/leads', { method: 'POST', body: JSON.stringify(data) }),
  updateLead: (id: string, data: any) =>
    request(`/leads/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateLeadStatus: (id: string, status: string) =>
    request(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteLead: (id: string) =>
    request(`/leads/${id}`, { method: 'DELETE' }),

  // Accounts
  getAccounts: (params?: Record<string, string>) =>
    request(`/accounts${buildQuery(params)}`),
  createAccountEntry: (data: any) =>
    request('/accounts', { method: 'POST', body: JSON.stringify(data) }),
  updateAccountEntry: (id: string, data: any) =>
    request(`/accounts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAccountEntry: (id: string) =>
    request(`/accounts/${id}`, { method: 'DELETE' }),

  // Fixed Admins (Read-only for Lead assignment)
  getTeam: () => request('/team'),

  // Labour & Team Payments
  getWorkers: (params?: Record<string, string>) =>
    request(`/labour/workers${buildQuery(params)}`),
  createWorker: (data: any) =>
    request('/labour/workers', { method: 'POST', body: JSON.stringify(data) }),
  updateWorker: (id: string, data: any) =>
    request(`/labour/workers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWorker: (id: string) =>
    request(`/labour/workers/${id}`, { method: 'DELETE' }),
  getLabourPayments: (params?: Record<string, string>) =>
    request(`/labour/payments${buildQuery(params)}`),
  createLabourPayment: (data: any) =>
    request('/labour/payments', { method: 'POST', body: JSON.stringify(data) }),
  updateLabourPayment: (id: string, data: any) =>
    request(`/labour/payments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLabourPayment: (id: string) =>
    request(`/labour/payments/${id}`, { method: 'DELETE' }),

  // Raw Materials (Stock) & Usage History
  getMaterialsOverview: (params?: Record<string, string>) =>
    request(`/materials${buildQuery(params)}`),
  updateMaterial: (id: string, data: any) =>
    request(`/materials/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  logStockInward: (data: any) =>
    request('/materials/inward', { method: 'POST', body: JSON.stringify(data) }),
  logStockUsage: (data: any) =>
    request('/materials/usage', { method: 'POST', body: JSON.stringify(data) }),
  deleteStockInward: (id: string) =>
    request(`/materials/inward/${id}`, { method: 'DELETE' }),
  deleteStockUsage: (id: string) =>
    request(`/materials/usage/${id}`, { method: 'DELETE' }),

  // Data Export
  getExportPreview: (params?: Record<string, string>) =>
    request(`/export/preview${buildQuery(params)}`),
  downloadLeadsCsv: (params?: Record<string, string>) =>
    downloadCsv('/export/leads', 'scooz-leads.csv', params),
  downloadAccountsCsv: (params?: Record<string, string>) =>
    downloadCsv('/export/accounts', 'scooz-accounts.csv', params),
  downloadLabourPaymentsCsv: (params?: Record<string, string>) =>
    downloadCsv('/export/labour-payments', 'scooz-labour-payments.csv', params),
  downloadMaterialsStockCsv: () =>
    downloadCsv('/export/materials-stock', 'scooz-materials-stock.csv'),
  downloadMaterialsPurchasesCsv: (params?: Record<string, string>) =>
    downloadCsv('/export/materials-purchases', 'scooz-materials-purchases.csv', params),
  downloadMaterialsUsageCsv: (params?: Record<string, string>) =>
    downloadCsv('/export/materials-usage', 'scooz-materials-usage.csv', params),
};
