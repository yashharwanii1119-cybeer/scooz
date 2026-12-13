import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { api } from '../services/api';
import { AccountEntry, AccountEntryType, PaymentMode } from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeleteConfirmationModal } from '../components/ui/DeleteConfirmationModal';
import { useAuth } from '../context/AuthContext';

const PAYMENT_MODES: PaymentMode[] = [
  'BANK_TRANSFER',
  'UPI',
  'CASH',
  'NEFT_RTGS',
  'CHEQUE',
  'CARD',
  'OTHER',
];

const REVENUE_CATEGORIES = [
  'Wholesale Sales',
  'Direct Retail',
  'Corporate Order',
  'Advance Payment',
  'Service Fee',
  'Other Revenue',
];

const EXPENSE_CATEGORIES = [
  'Raw Materials',
  'Payroll',
  'Rent & Utilities',
  'Logistics',
  'Marketing',
  'Office Supplies',
  'Other Expense',
];

const emptyForm = {
  type: 'REVENUE' as AccountEntryType,
  amount: '',
  category: 'Wholesale Sales',
  description: '',
  reference: '',
  paymentMode: 'BANK_TRANSFER' as PaymentMode,
  entryDate: new Date().toISOString().split('T')[0],
};

export const AccountsPage: React.FC = () => {
  const { activeAdmin } = useAuth();
  const [entries, setEntries] = useState<AccountEntry[]>([]);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    netBalance: 0,
    entryCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'ALL' | AccountEntryType>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<AccountEntry | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete state
  const [entryToDelete, setEntryToDelete] = useState<AccountEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadAccounts();
  }, [typeFilter, fromDate, toDate, searchQuery]);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (typeFilter !== 'ALL') params.type = typeFilter;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.getAccounts(params);
      if (res.success) {
        setEntries(res.entries || []);
        if (res.summary) setSummary(res.summary);
      }
    } catch (err) {
      console.error('Failed to load accounts:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(val || 0);

  const openCreateModal = (initialType: AccountEntryType) => {
    setEditingEntry(null);
    setForm({
      ...emptyForm,
      type: initialType,
      category: initialType === 'REVENUE' ? REVENUE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
      entryDate: new Date().toISOString().split('T')[0],
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (entry: AccountEntry) => {
    setEditingEntry(entry);
    setForm({
      type: entry.type,
      amount: String(entry.amount),
      category: entry.category,
      description: entry.description,
      reference: entry.reference || '',
      paymentMode: entry.paymentMode,
      entryDate: entry.entryDate
        ? new Date(entry.entryDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        ...form,
        amount: parseFloat(form.amount),
        recordedBy: activeAdmin,
      };
      if (editingEntry) {
        await api.updateAccountEntry(editingEntry.id, payload);
      } else {
        await api.createAccountEntry(payload);
      }
      setIsModalOpen(false);
      await loadAccounts();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteAccountEntry(entryToDelete.id);
      setEntryToDelete(null);
      await loadAccounts();
    } catch (err: any) {
      alert(err.message || 'Failed to delete entry');
    } finally {
      setIsDeleting(false);
    }
  };

  const categories = form.type === 'REVENUE' ? REVENUE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      {/* Header & Quick Add Actions */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12]">Accounts & Ledger</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Track company revenue inflows and operational expenses with running profit totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openCreateModal('REVENUE')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition-all"
          >
            <Plus size={15} />
            <span>Add Revenue</span>
          </button>
          <button
            onClick={() => openCreateModal('EXPENSE')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B84A39] hover:bg-[#9E3B2C] text-white text-xs font-bold shadow-sm transition-all"
          >
            <Plus size={15} />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Running Totals Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <TrendingUp size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">
            {formatCurrency(summary.totalRevenue)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {fromDate || toDate ? 'Within selected date range' : 'All recorded revenue'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Expenses
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] text-[#B84A39] flex items-center justify-center">
              <TrendingDown size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#B84A39] mt-2">
            {formatCurrency(summary.totalExpenses)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {fromDate || toDate ? 'Within selected date range' : 'All recorded expenses'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Net Profit / Balance
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#3E2723]/10 text-[#3E2723] flex items-center justify-center">
              <Wallet size={18} />
            </div>
          </div>
          <p
            className={`text-2xl font-black mt-2 ${
              summary.netBalance >= 0 ? 'text-[#3E2723]' : 'text-[#B84A39]'
            }`}
          >
            {formatCurrency(summary.netBalance)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Showing {summary.entryCount} matching {summary.entryCount === 1 ? 'entry' : 'entries'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(['ALL', 'REVENUE', 'EXPENSE'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  typeFilter === t
                    ? 'bg-[#3E2723] text-white border-[#3E2723]'
                    : 'bg-[#FAF7F2] text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
                }`}
              >
                {t === 'ALL' ? 'All Entries' : t === 'REVENUE' ? 'Revenue Only' : 'Expenses Only'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-stone-500">
              <Calendar size={14} />
              <span>From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#E6DDD0] text-xs text-stone-700"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-stone-500">
              <span>To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#E6DDD0] text-xs text-stone-700"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
              >
                Clear Dates
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 text-stone-400" size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by entry code, category, client/vendor description, or reference..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C]"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-stone-400">Loading financial entries...</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-bold text-[#2C1A12]">No financial entries found</p>
            <p className="text-xs text-stone-500 mt-1">
              Record a revenue or expense transaction or adjust your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3.5 px-4">Code & Date</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Description / Client or Vendor</th>
                  <th className="py-3.5 px-4">Payment Mode</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-xs">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#3E2723] block">
                        {entry.entryCode}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {new Date(entry.entryDate).toLocaleDateString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(entry.type)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-stone-700">
                      {entry.category}
                    </td>
                    <td className="py-3.5 px-4 max-w-sm">
                      <p className="font-medium text-[#2C1A12]">{entry.description}</p>
                      {entry.reference && (
                        <p className="text-[11px] text-stone-400 font-mono mt-0.5">
                          Ref: {entry.reference}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F5EFE6] text-[#5D4037] font-semibold text-[11px]">
                        {entry.paymentMode.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-right font-black">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          entry.type === 'REVENUE' ? 'text-teal-700' : 'text-[#B84A39]'
                        }`}
                      >
                        {entry.type === 'REVENUE' ? (
                          <ArrowUpRight size={14} />
                        ) : (
                          <ArrowDownRight size={14} />
                        )}
                        {formatCurrency(entry.amount)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(entry)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6] transition-colors"
                          title="Edit entry"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => setEntryToDelete(entry)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0] transition-colors"
                          title="Delete entry"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Entry Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingEntry
            ? `Edit Entry (${editingEntry.entryCode})`
            : `Record ${form.type === 'REVENUE' ? 'Revenue' : 'Expense'}`
        }
        subtitle="Tag entry as Revenue or Expense with category, reference, and payment mode"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {formError}
            </div>
          )}

          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F5EFE6]">
            {(['REVENUE', 'EXPENSE'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    type: t,
                    category: t === 'REVENUE' ? REVENUE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                  })
                }
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  form.type === t
                    ? t === 'REVENUE'
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-[#B84A39] text-white shadow-sm'
                    : 'text-stone-600 hover:text-[#2C1A12]'
                }`}
              >
                {t === 'REVENUE' ? 'Revenue (+)' : 'Expense (-)'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="e.g. 25000"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Category *</label>
              <select
                value={categories.includes(form.category) ? form.category : categories[0]}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Description / Client or Vendor Reference *
            </label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Apex Retail invoice settlement or Material vendor payment"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Payment Mode
              </label>
              <select
                value={form.paymentMode}
                onChange={(e) =>
                  setForm({ ...form, paymentMode: e.target.value as PaymentMode })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={form.entryDate}
                onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Ref / Invoice #
              </label>
              <input
                type="text"
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder="INV-2026-101"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingEntry ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(entryToDelete)}
        onClose={() => setEntryToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Financial Entry"
        itemType="transaction"
        itemName={entryToDelete?.description}
        itemId={entryToDelete?.entryCode}
        isDeleting={isDeleting}
      />
    </div>
  );
};
