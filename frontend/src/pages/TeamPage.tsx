import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Wallet,
  Banknote,
  Clock,
  Users,
  Calendar,
  UserPlus,
  Phone,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AdminName,
  LabourPayment,
  LabourPaymentMode,
  LabourPaymentType,
  Worker,
  WorkerPaymentBreakdown,
} from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeleteConfirmationModal } from '../components/ui/DeleteConfirmationModal';
import { useAuth } from '../context/AuthContext';

const PAYMENT_TYPES: { value: LabourPaymentType; label: string }[] = [
  { value: 'DAILY_WAGE', label: 'Daily Wage' },
  { value: 'PIECE_RATE', label: 'Piece-Rate' },
  { value: 'SALARY', label: 'Salary' },
  { value: 'ADVANCE', label: 'Advance' },
  { value: 'BONUS', label: 'Bonus' },
  { value: 'DEDUCTION', label: 'Deduction' },
];

const PAYMENT_MODES: { value: LabourPaymentMode; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
];

const WORK_TYPES = [
  'Cutting',
  'Stitching',
  'Pasting',
  'Finishing',
  'Sole Fitting',
  'Packing',
  'Helper',
  'Supervisor',
  'Staff',
];

const RATE_TYPES = ['Daily', 'Piece-Rate', 'Monthly'];

export const TeamPage: React.FC = () => {
  const { activeAdmin } = useAuth();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [payments, setPayments] = useState<LabourPayment[]>([]);
  const [breakdown, setBreakdown] = useState<WorkerPaymentBreakdown[]>([]);
  const [summary, setSummary] = useState({
    totalPaidThisMonth: 0,
    totalAdvances: 0,
    totalDeductions: 0,
    pendingBalance: 0,
    totalNetPaid: 0,
    entryCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ledger' | 'breakdown' | 'workers'>('ledger');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [workerFilter, setWorkerFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Payment Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<LabourPayment | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    workerId: '',
    workerName: '',
    roleOrWorkType: 'Stitching',
    paymentType: 'DAILY_WAGE' as LabourPaymentType,
    amount: '',
    paymentMode: 'CASH' as LabourPaymentMode,
    paymentDate: new Date().toISOString().split('T')[0],
    notes: '',
    recordedBy: activeAdmin as AdminName,
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Worker Modal (Payroll contact only, no login)
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [workerForm, setWorkerForm] = useState({
    name: '',
    roleOrWorkType: 'Stitching',
    phone: '',
    rateType: 'Daily',
    baseRate: '',
    active: true,
  });
  const [savingWorker, setSavingWorker] = useState(false);
  const [workerError, setWorkerError] = useState<string | null>(null);

  // Delete state
  const [paymentToDelete, setPaymentToDelete] = useState<LabourPayment | null>(null);
  const [workerToDelete, setWorkerToDelete] = useState<Worker | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadWorkers();
  }, []);

  useEffect(() => {
    loadPayments();
  }, [searchQuery, workerFilter, typeFilter, modeFilter, fromDate, toDate]);

  const loadWorkers = async () => {
    try {
      const res = await api.getWorkers();
      if (res.success) setWorkers(res.workers || []);
    } catch (err) {
      console.error('Failed to load workers:', err);
    }
  };

  const loadPayments = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (workerFilter !== 'ALL') params.workerName = workerFilter;
      if (typeFilter !== 'ALL') params.paymentType = typeFilter;
      if (modeFilter !== 'ALL') params.paymentMode = modeFilter;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const res = await api.getLabourPayments(params);
      if (res.success) {
        setPayments(res.payments || []);
        if (res.summary) setSummary(res.summary);
        setBreakdown(res.workerBreakdown || []);
      }
    } catch (err) {
      console.error('Failed to load labour payments:', err);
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

  const openRecordPaymentModal = (presetWorker?: Worker) => {
    setEditingPayment(null);
    setPaymentError(null);
    setPaymentForm({
      workerId: presetWorker?.id || '',
      workerName: presetWorker?.name || '',
      roleOrWorkType: presetWorker?.roleOrWorkType || 'Stitching',
      paymentType: 'DAILY_WAGE',
      amount: presetWorker?.baseRate ? String(presetWorker.baseRate) : '',
      paymentMode: 'CASH',
      paymentDate: new Date().toISOString().split('T')[0],
      notes: '',
      recordedBy: activeAdmin,
    });
    setIsPaymentModalOpen(true);
  };

  const openEditPaymentModal = (payment: LabourPayment) => {
    setEditingPayment(payment);
    setPaymentError(null);
    setPaymentForm({
      workerId: payment.workerId || '',
      workerName: payment.workerName,
      roleOrWorkType: payment.roleOrWorkType,
      paymentType: payment.paymentType,
      amount: String(payment.amount),
      paymentMode: payment.paymentMode,
      paymentDate: payment.paymentDate
        ? new Date(payment.paymentDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      notes: payment.notes || '',
      recordedBy: payment.recordedBy === 'Akash' ? 'Akash' : 'Honey',
    });
    setIsPaymentModalOpen(true);
  };

  const handleWorkerSelectChange = (workerId: string) => {
    const selected = workers.find((w) => w.id === workerId);
    if (selected) {
      setPaymentForm((prev) => ({
        ...prev,
        workerId: selected.id,
        workerName: selected.name,
        roleOrWorkType: selected.roleOrWorkType,
        amount: prev.amount || (selected.baseRate ? String(selected.baseRate) : ''),
      }));
    } else {
      setPaymentForm((prev) => ({
        ...prev,
        workerId: '',
      }));
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);
    setSavingPayment(true);
    try {
      const payload = {
        ...paymentForm,
        workerId: paymentForm.workerId || null,
        amount: parseFloat(paymentForm.amount),
      };
      if (editingPayment) {
        await api.updateLabourPayment(editingPayment.id, payload);
      } else {
        await api.createLabourPayment(payload);
      }
      setIsPaymentModalOpen(false);
      await Promise.all([loadPayments(), loadWorkers()]);
    } catch (err: any) {
      setPaymentError(err.message || 'Failed to save payment');
    } finally {
      setSavingPayment(false);
    }
  };

  const openAddWorkerModal = () => {
    setEditingWorker(null);
    setWorkerError(null);
    setWorkerForm({
      name: '',
      roleOrWorkType: 'Stitching',
      phone: '',
      rateType: 'Daily',
      baseRate: '',
      active: true,
    });
    setIsWorkerModalOpen(true);
  };

  const openEditWorkerModal = (w: Worker) => {
    setEditingWorker(w);
    setWorkerError(null);
    setWorkerForm({
      name: w.name,
      roleOrWorkType: w.roleOrWorkType,
      phone: w.phone || '',
      rateType: w.rateType || 'Daily',
      baseRate: String(w.baseRate || 0),
      active: w.active,
    });
    setIsWorkerModalOpen(true);
  };

  const handleSaveWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkerError(null);
    setSavingWorker(true);
    try {
      const payload = {
        ...workerForm,
        baseRate: parseFloat(workerForm.baseRate || '0'),
      };
      if (editingWorker) {
        await api.updateWorker(editingWorker.id, payload);
      } else {
        await api.createWorker(payload);
      }
      setIsWorkerModalOpen(false);
      await loadWorkers();
    } catch (err: any) {
      setWorkerError(err.message || 'Failed to save worker');
    } finally {
      setSavingWorker(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!paymentToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteLabourPayment(paymentToDelete.id);
      setPaymentToDelete(null);
      await Promise.all([loadPayments(), loadWorkers()]);
    } catch (err: any) {
      alert(err.message || 'Failed to delete payment');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteWorker = async () => {
    if (!workerToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteWorker(workerToDelete.id);
      setWorkerToDelete(null);
      await loadWorkers();
    } catch (err: any) {
      alert(err.message || 'Failed to delete worker');
    } finally {
      setIsDeleting(false);
    }
  };

  const uniqueWorkerNames = Array.from(
    new Set([
      ...workers.map((w) => w.name),
      ...breakdown.map((b) => b.workerName),
    ])
  ).sort();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12] flex items-center gap-2">
            <Wallet size={20} className="text-[#8D5B4C]" />
            Labour & Team Money History
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Track daily wages, piece-rate payouts, salaries, and advances across workers and staff.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openAddWorkerModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D6C7B2] bg-[#FAF7F2] hover:bg-[#F5EFE6] text-[#3E2723] text-xs font-bold transition-all"
          >
            <UserPlus size={15} />
            <span>Add Worker / Labour</span>
          </button>
          <button
            onClick={() => openRecordPaymentModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-md shadow-[#3E2723]/15 transition-all"
          >
            <Plus size={16} />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Paid (This Month)
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Banknote size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">
            {formatCurrency(summary.totalPaidThisMonth)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Net disbursements this calendar month
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Advances
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-amber-700 mt-2">
            {formatCurrency(summary.totalAdvances)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Deductions settled: {formatCurrency(summary.totalDeductions)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Pending / Advance Balance
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] text-[#B84A39] flex items-center justify-center">
              <Wallet size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#B84A39] mt-2">
            {formatCurrency(summary.pendingBalance)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Outstanding advances yet to be deducted
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Worker-Wise Roster
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#F5EFE6] text-[#5D4037] flex items-center justify-center">
              <Users size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2C1A12] mt-2">
            {workers.filter((w) => w.active).length}
            <span className="text-sm font-semibold text-stone-400 ml-1.5">active</span>
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            All-time net paid: {formatCurrency(summary.totalNetPaid)}
          </p>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'ledger', label: `Payment History (${payments.length})` },
          { key: 'breakdown', label: `Worker-wise Breakdown (${breakdown.length})` },
          { key: 'workers', label: `Payroll Workers Roster (${workers.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
              activeTab === tab.key
                ? 'bg-[#3E2723] text-white border-[#3E2723]'
                : 'bg-white text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'ledger' && (
        <>
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="lg:col-span-2 relative">
                <Search className="absolute left-3.5 top-2.5 text-stone-400" size={16} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search worker, work type, payment code, or notes..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
                />
              </div>

              <select
                value={workerFilter}
                onChange={(e) => setWorkerFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs font-semibold text-stone-700 bg-white"
              >
                <option value="ALL">All Workers</option>
                {uniqueWorkerNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs font-semibold text-stone-700 bg-white"
              >
                <option value="ALL">All Payment Types</option>
                {PAYMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs font-semibold text-stone-700 bg-white"
              >
                <option value="ALL">All Payment Modes</option>
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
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
              {(fromDate || toDate || workerFilter !== 'ALL' || typeFilter !== 'ALL' || modeFilter !== 'ALL' || searchQuery) && (
                <button
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setWorkerFilter('ALL');
                    setTypeFilter('ALL');
                    setModeFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#6D4C41] hover:bg-[#F5EFE6]"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Payment History Table */}
          <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-xs text-stone-400">
                Loading payment history...
              </div>
            ) : payments.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-bold text-[#2C1A12]">No payment records found</p>
                <p className="text-xs text-stone-500 mt-1">
                  Click "Record Payment" to log wages, advances, or salaries.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      <th className="py-3.5 px-4">Code & Date</th>
                      <th className="py-3.5 px-4">Worker & Work Type</th>
                      <th className="py-3.5 px-4">Payment Type</th>
                      <th className="py-3.5 px-4">Mode</th>
                      <th className="py-3.5 px-4">Notes</th>
                      <th className="py-3.5 px-4">Recorded By</th>
                      <th className="py-3.5 px-4 text-right">Amount</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA] text-xs">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-[#6D4C41] block">
                            {p.paymentCode}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {new Date(p.paymentDate).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#2C1A12]">{p.workerName}</p>
                          <p className="text-[11px] text-stone-500">{p.roleOrWorkType}</p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getStatusBadge(p.paymentType)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F5EFE6] text-[#5D4037] font-semibold text-[11px]">
                            {p.paymentMode.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-stone-600 line-clamp-2">{p.notes || '—'}</p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#3E2723]/10 text-[#3E2723] font-bold text-[11px]">
                            {p.recordedBy}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-black">
                          <span
                            className={
                              p.paymentType === 'DEDUCTION' ? 'text-[#B84A39]' : 'text-teal-700'
                            }
                          >
                            {p.paymentType === 'DEDUCTION' ? '-' : ''}
                            {formatCurrency(p.amount)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditPaymentModal(p)}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6]"
                              title="Edit payment"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              onClick={() => setPaymentToDelete(p)}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0]"
                              title="Delete payment"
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
        </>
      )}

      {activeTab === 'breakdown' && (
        <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
          {breakdown.length === 0 ? (
            <div className="p-12 text-center text-xs text-stone-500">
              No worker payment summaries available yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    <th className="py-3.5 px-4">Worker Name</th>
                    <th className="py-3.5 px-4">Work Type</th>
                    <th className="py-3.5 px-4 text-right">Wages / Salary / Bonus</th>
                    <th className="py-3.5 px-4 text-right">Advances</th>
                    <th className="py-3.5 px-4 text-right">Deductions</th>
                    <th className="py-3.5 px-4 text-right">Open Advance Balance</th>
                    <th className="py-3.5 px-4 text-right">Net Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7DA] text-xs">
                  {breakdown.map((b) => (
                    <tr key={b.workerName} className="hover:bg-[#FAF7F2]/80">
                      <td className="py-3.5 px-4 font-bold text-[#2C1A12]">
                        {b.workerName}{' '}
                        <span className="text-[11px] font-normal text-stone-400">
                          ({b.paymentCount} entries)
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-stone-600">{b.roleOrWorkType}</td>
                      <td className="py-3.5 px-4 text-right font-semibold text-stone-800">
                        {formatCurrency(b.totalWages)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-amber-700">
                        {formatCurrency(b.totalAdvances)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#B84A39]">
                        {formatCurrency(b.totalDeductions)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#B84A39]">
                        {formatCurrency(b.pendingBalance)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-teal-700">
                        {formatCurrency(b.netPaid)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'workers' && (
        <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
          {workers.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-bold text-[#2C1A12]">No workers in roster yet</p>
              <p className="text-xs text-stone-500 mt-1">
                Add workers/labours by name, work type, and rate for fast payroll logging.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    <th className="py-3.5 px-4">Worker Name</th>
                    <th className="py-3.5 px-4">Work Type</th>
                    <th className="py-3.5 px-4">Rate</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Net Paid</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7DA] text-xs">
                  {workers.map((w) => (
                    <tr key={w.id} className="hover:bg-[#FAF7F2]/80">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#2C1A12]">{w.name}</p>
                        {w.phone && (
                          <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                            <Phone size={10} />
                            {w.phone}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-stone-700">
                        {w.roleOrWorkType}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-[#2C1A12]">
                          {formatCurrency(w.baseRate)}
                        </span>{' '}
                        <span className="text-stone-400">/ {w.rateType}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(w.active ? 'ACTIVE' : 'INACTIVE')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-teal-700">
                        {formatCurrency(w.stats?.totalPaid || 0)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openRecordPaymentModal(w)}
                            className="px-2.5 py-1 rounded-lg bg-[#6D4C41] hover:bg-[#5D4037] text-white text-[11px] font-bold"
                          >
                            + Pay
                          </button>
                          <button
                            onClick={() => openEditWorkerModal(w)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6]"
                            title="Edit worker"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => setWorkerToDelete(w)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0]"
                            title="Remove worker"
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
      )}

      {/* Record / Edit Payment Modal */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        title={
          editingPayment
            ? `Edit Payment (${editingPayment.paymentCode})`
            : 'Record Labour / Team Payment'
        }
        subtitle="Log wage, salary, piece-rate, advance, bonus, or deduction"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          {paymentError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {paymentError}
            </div>
          )}

          {workers.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Select From Roster (Optional)
              </label>
              <select
                value={paymentForm.workerId}
                onChange={(e) => handleWorkerSelectChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="">-- Enter worker name manually --</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.roleOrWorkType})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Worker / Member Name *
              </label>
              <input
                type="text"
                required
                value={paymentForm.workerName}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, workerName: e.target.value })
                }
                placeholder="e.g. Raju Kumar"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Role / Work Type *
              </label>
              <select
                value={
                  WORK_TYPES.includes(paymentForm.roleOrWorkType)
                    ? paymentForm.roleOrWorkType
                    : 'Staff'
                }
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, roleOrWorkType: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {WORK_TYPES.map((wt) => (
                  <option key={wt} value={wt}>
                    {wt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Payment Type *
              </label>
              <select
                value={paymentForm.paymentType}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    paymentType: e.target.value as LabourPaymentType,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {PAYMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                placeholder="e.g. 1500"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentForm.paymentMode}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    paymentMode: e.target.value as LabourPaymentMode,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentForm.paymentDate}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, paymentDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Recorded By (Admin) *
              </label>
              <select
                value={paymentForm.recordedBy}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    recordedBy: e.target.value as AdminName,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="Honey">Honey</option>
                <option value="Akash">Akash</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              placeholder="e.g. Weekly stitching batch settlement or advance note"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPayment}
              className="px-5 py-2 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {savingPayment
                ? 'Saving...'
                : editingPayment
                ? 'Update Payment'
                : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Worker Modal (Payroll contact only) */}
      <Modal
        isOpen={isWorkerModalOpen}
        onClose={() => setIsWorkerModalOpen(false)}
        title={editingWorker ? `Edit Worker — ${editingWorker.name}` : 'Add Worker / Labour Name'}
        subtitle="Payroll roster entry only (no login credentials required)"
      >
        <form onSubmit={handleSaveWorker} className="space-y-4">
          {workerError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {workerError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Worker / Labour Name *
              </label>
              <input
                type="text"
                required
                value={workerForm.name}
                onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })}
                placeholder="e.g. Suresh Yadav"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Role / Work Type *
              </label>
              <select
                value={workerForm.roleOrWorkType}
                onChange={(e) =>
                  setWorkerForm({ ...workerForm, roleOrWorkType: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {WORK_TYPES.map((wt) => (
                  <option key={wt} value={wt}>
                    {wt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={workerForm.phone}
                onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })}
                placeholder="+91 98200 12345"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Rate Type</label>
              <select
                value={workerForm.rateType}
                onChange={(e) => setWorkerForm({ ...workerForm, rateType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {RATE_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Base Rate (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={workerForm.baseRate}
                onChange={(e) => setWorkerForm({ ...workerForm, baseRate: e.target.value })}
                placeholder="e.g. 650"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="worker-active"
              type="checkbox"
              checked={workerForm.active}
              onChange={(e) => setWorkerForm({ ...workerForm, active: e.target.checked })}
              className="rounded border-[#D6C7B2]"
            />
            <label htmlFor="worker-active" className="text-xs font-semibold text-stone-700">
              Active worker in payroll roster
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setIsWorkerModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingWorker}
              className="px-5 py-2 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {savingWorker ? 'Saving...' : editingWorker ? 'Save Changes' : 'Add Worker'}
            </button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(paymentToDelete)}
        onClose={() => setPaymentToDelete(null)}
        onConfirm={handleDeletePayment}
        title="Delete Payment Entry"
        itemType="payment record"
        itemName={paymentToDelete?.workerName}
        itemId={paymentToDelete?.paymentCode}
        isDeleting={isDeleting}
      />

      <DeleteConfirmationModal
        isOpen={Boolean(workerToDelete)}
        onClose={() => setWorkerToDelete(null)}
        onConfirm={handleDeleteWorker}
        title="Remove Worker From Roster"
        itemType="worker"
        itemName={workerToDelete?.name}
        itemId={workerToDelete?.roleOrWorkType}
        warningText="Removing this worker removes them from the roster dropdown. Existing payment history records remain preserved."
        isDeleting={isDeleting}
      />
    </div>
  );
};
