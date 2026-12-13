import React, { useEffect, useState } from 'react';
import {
  Package,
  Plus,
  Minus,
  Search,
  AlertTriangle,
  IndianRupee,
  TrendingDown,
  ShoppingCart,
  Trash2,
  Edit2,
  Calendar,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AdminName,
  PurchasePaymentStatus,
  RawMaterial,
  StockInward,
  StockUsage,
  Worker,
} from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeleteConfirmationModal } from '../components/ui/DeleteConfirmationModal';
import { useAuth } from '../context/AuthContext';

const MATERIAL_UNITS = ['kg', 'meters', 'sheets', 'pairs', 'liters', 'pcs', 'rolls'];
const MATERIAL_CATEGORIES = [
  'Upper / Rexine',
  'Sole',
  'EVA / Sheet',
  'Adhesive / Glue',
  'Packaging / Box',
  'Thread / Stitching',
  'Accessories',
  'General',
];
const PAYMENT_STATUSES: PurchasePaymentStatus[] = ['PAID', 'PENDING', 'PARTIAL'];

export const MaterialsPage: React.FC = () => {
  const { activeAdmin } = useAuth();
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [inwards, setInwards] = useState<StockInward[]>([]);
  const [usages, setUsages] = useState<StockUsage[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [summary, setSummary] = useState({
    totalMaterials: 0,
    totalStockValue: 0,
    lowStockCount: 0,
    totalPurchasesThisMonth: 0,
    totalConsumedQuantity: 0,
    totalUsageLogs: 0,
  });
  const [loading, setLoading] = useState(true);
  const [historyTab, setHistoryTab] = useState<'inward' | 'usage'>('inward');
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Inward Purchase Modal
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    materialId: '',
    materialName: '',
    category: 'Upper / Rexine',
    unit: 'meters',
    lowStockThreshold: '10',
    supplierName: '',
    supplierContact: '',
    billNumber: '',
    quantityPurchased: '',
    unitCost: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    paymentStatus: 'PAID' as PurchasePaymentStatus,
    notes: '',
    recordedBy: activeAdmin as AdminName,
  });
  const [savingPurchase, setSavingPurchase] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // Usage Modal
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [usageForm, setUsageForm] = useState({
    materialId: '',
    quantityUsed: '',
    usedFor: '',
    workerId: '',
    usedByWorker: '',
    usageDate: new Date().toISOString().split('T')[0],
    notes: '',
    recordedBy: activeAdmin as AdminName,
  });
  const [savingUsage, setSavingUsage] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);

  // Edit Material Metadata Modal
  const [editingMaterial, setEditingMaterial] = useState<RawMaterial | null>(null);
  const [editMatForm, setEditMatForm] = useState({
    materialName: '',
    category: 'General',
    unit: 'pcs',
    supplierName: '',
    supplierContact: '',
    lowStockThreshold: '10',
  });
  const [savingMat, setSavingMat] = useState(false);

  // Delete confirmation
  const [inwardToDelete, setInwardToDelete] = useState<StockInward | null>(null);
  const [usageToDelete, setUsageToDelete] = useState<StockUsage | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    api.getWorkers({ active: 'true' }).then((res) => {
      if (res.success) setWorkers(res.workers || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    loadMaterials();
  }, [searchQuery, fromDate, toDate]);

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const res = await api.getMaterialsOverview(params);
      if (res.success) {
        setMaterials(res.materials || []);
        setInwards(res.inwards || []);
        setUsages(res.usages || []);
        if (res.summary) setSummary(res.summary);
      }
    } catch (err) {
      console.error('Failed to load raw materials:', err);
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

  const openPurchaseModal = (presetMaterial?: RawMaterial) => {
    setPurchaseError(null);
    setPurchaseForm({
      materialId: presetMaterial?.id || '',
      materialName: presetMaterial?.materialName || '',
      category: presetMaterial?.category || 'Upper / Rexine',
      unit: presetMaterial?.unit || 'meters',
      lowStockThreshold: presetMaterial ? String(presetMaterial.lowStockThreshold) : '10',
      supplierName: presetMaterial?.supplierName || '',
      supplierContact: presetMaterial?.supplierContact || '',
      billNumber: '',
      quantityPurchased: '',
      unitCost: presetMaterial?.unitCost ? String(presetMaterial.unitCost) : '',
      purchaseDate: new Date().toISOString().split('T')[0],
      paymentStatus: 'PAID',
      notes: '',
      recordedBy: activeAdmin,
    });
    setIsPurchaseModalOpen(true);
  };

  const openUsageModal = (presetMaterial?: RawMaterial) => {
    setUsageError(null);
    const defaultMat = presetMaterial || materials[0];
    setUsageForm({
      materialId: defaultMat?.id || '',
      quantityUsed: '',
      usedFor: '',
      workerId: '',
      usedByWorker: '',
      usageDate: new Date().toISOString().split('T')[0],
      notes: '',
      recordedBy: activeAdmin,
    });
    setIsUsageModalOpen(true);
  };

  const openEditMaterialModal = (m: RawMaterial) => {
    setEditingMaterial(m);
    setEditMatForm({
      materialName: m.materialName,
      category: m.category,
      unit: m.unit,
      supplierName: m.supplierName,
      supplierContact: m.supplierContact || '',
      lowStockThreshold: String(m.lowStockThreshold),
    });
  };

  const handleMaterialDropdownInPurchase = (materialId: string) => {
    const found = materials.find((m) => m.id === materialId);
    if (found) {
      setPurchaseForm((prev) => ({
        ...prev,
        materialId: found.id,
        materialName: found.materialName,
        category: found.category,
        unit: found.unit,
        supplierName: found.supplierName,
        supplierContact: found.supplierContact || '',
        unitCost: String(found.unitCost),
        lowStockThreshold: String(found.lowStockThreshold),
      }));
    } else {
      setPurchaseForm((prev) => ({
        ...prev,
        materialId: '',
        materialName: '',
      }));
    }
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setPurchaseError(null);
    setSavingPurchase(true);
    try {
      await api.logStockInward({
        ...purchaseForm,
        materialId: purchaseForm.materialId || null,
        quantityPurchased: parseFloat(purchaseForm.quantityPurchased),
        unitCost: parseFloat(purchaseForm.unitCost),
        lowStockThreshold: parseFloat(purchaseForm.lowStockThreshold || '10'),
      });
      setIsPurchaseModalOpen(false);
      await loadMaterials();
    } catch (err: any) {
      setPurchaseError(err.message || 'Failed to log stock purchase');
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleSaveUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsageError(null);
    setSavingUsage(true);
    try {
      await api.logStockUsage({
        ...usageForm,
        workerId: usageForm.workerId || null,
        quantityUsed: parseFloat(usageForm.quantityUsed),
      });
      setIsUsageModalOpen(false);
      await loadMaterials();
    } catch (err: any) {
      setUsageError(err.message || 'Failed to log stock usage');
    } finally {
      setSavingUsage(false);
    }
  };

  const handleSaveEditMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial) return;
    setSavingMat(true);
    try {
      await api.updateMaterial(editingMaterial.id, {
        ...editMatForm,
        lowStockThreshold: parseFloat(editMatForm.lowStockThreshold || '10'),
      });
      setEditingMaterial(null);
      await loadMaterials();
    } catch (err: any) {
      alert(err.message || 'Failed to update material');
    } finally {
      setSavingMat(false);
    }
  };

  const handleDeleteInward = async () => {
    if (!inwardToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteStockInward(inwardToDelete.id);
      setInwardToDelete(null);
      await loadMaterials();
    } catch (err: any) {
      alert(err.message || 'Failed to delete purchase record');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteUsage = async () => {
    if (!usageToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteStockUsage(usageToDelete.id);
      setUsageToDelete(null);
      await loadMaterials();
    } catch (err: any) {
      alert(err.message || 'Failed to delete usage record');
    } finally {
      setIsDeleting(false);
    }
  };

  const autoPurchaseTotal =
    (parseFloat(purchaseForm.quantityPurchased || '0') || 0) *
    (parseFloat(purchaseForm.unitCost || '0') || 0);

  const selectedUsageMaterial = materials.find((m) => m.id === usageForm.materialId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12] flex items-center gap-2">
            <Package size={20} className="text-[#8D5B4C]" />
            Raw Materials (Stock) & Usage History
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Track inward material purchases, supplier details, live stock levels, and production consumption.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openPurchaseModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition-all"
          >
            <Plus size={15} />
            <span>Log Purchase (+)</span>
          </button>
          <button
            onClick={() => openUsageModal()}
            disabled={materials.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm transition-all disabled:opacity-40"
          >
            <Minus size={15} />
            <span>Log Usage (-)</span>
          </button>
        </div>
      </div>

      {/* 4 Stock Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Stock Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <IndianRupee size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">
            {formatCurrency(summary.totalStockValue)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Across {summary.totalMaterials} material{summary.totalMaterials === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Low-Stock Alerts
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
          </div>
          <p
            className={`text-2xl font-black mt-2 ${
              summary.lowStockCount > 0 ? 'text-[#B84A39]' : 'text-[#2C1A12]'
            }`}
          >
            {summary.lowStockCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {summary.lowStockCount > 0
              ? 'Materials at or below reorder threshold'
              : 'All materials adequately stocked'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Purchases (This Month)
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#F5EFE6] text-[#6D4C41] flex items-center justify-center">
              <ShoppingCart size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#3E2723] mt-2">
            {formatCurrency(summary.totalPurchasesThisMonth)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {inwards.length} inward bill{inwards.length === 1 ? '' : 's'} logged
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Material Consumed
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] text-[#B84A39] flex items-center justify-center">
              <TrendingDown size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2C1A12] mt-2">
            {summary.totalConsumedQuantity.toLocaleString('en-IN')}
            <span className="text-xs font-semibold text-stone-400 ml-1.5">units</span>
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {summary.totalUsageLogs} production usage log{summary.totalUsageLogs === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Search & Date Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 text-stone-400" size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search material name, supplier, bill #, batch purpose, or worker..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
          />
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
          {(fromDate || toDate || searchQuery) && (
            <button
              onClick={() => {
                setFromDate('');
                setToDate('');
                setSearchQuery('');
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#6D4C41] hover:bg-[#F5EFE6]"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Current Inventory Table */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DDD0] bg-[#FAF7F2] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#2C1A12]">Current Raw Material Inventory</h3>
          <span className="text-xs text-stone-500 font-semibold">
            {materials.length} material{materials.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-stone-400">Loading inventory...</div>
        ) : materials.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-bold text-[#2C1A12]">No raw materials recorded yet</p>
            <p className="text-xs text-stone-500 mt-1">
              Click "Log Purchase (+)" to add your first material and supplier inward stock.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4 text-right">Unit Cost</th>
                  <th className="py-3 px-4 text-right">Purchased</th>
                  <th className="py-3 px-4 text-right">Used</th>
                  <th className="py-3 px-4 text-right">Available Stock</th>
                  <th className="py-3 px-4 text-right">Stock Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-xs">
                {materials.map((m) => {
                  const statusKey =
                    m.currentStock <= 0
                      ? 'OUT_OF_STOCK'
                      : m.isLowStock
                      ? 'LOW_STOCK'
                      : 'IN_STOCK';
                  return (
                    <tr key={m.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#6D4C41] text-[11px]">
                            {m.materialCode}
                          </span>
                          <span className="font-bold text-[#2C1A12]">{m.materialName}</span>
                        </div>
                        <span className="text-[11px] text-stone-500">{m.category}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-stone-800">{m.supplierName}</p>
                        {m.supplierContact && (
                          <p className="text-[11px] text-stone-400">{m.supplierContact}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-stone-700 whitespace-nowrap">
                        {formatCurrency(m.unitCost)} / {m.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-teal-700 whitespace-nowrap">
                        +{m.totalPurchased} {m.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#B84A39] whitespace-nowrap">
                        -{m.totalUsed} {m.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-black text-[#2C1A12]">
                            {m.currentStock} {m.unit}
                          </span>
                          {getStatusBadge(statusKey)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openPurchaseModal(m)}
                            className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold"
                            title="Log inward purchase"
                          >
                            + In
                          </button>
                          <button
                            onClick={() => openUsageModal(m)}
                            disabled={m.currentStock <= 0}
                            className="px-2.5 py-1 rounded-lg bg-[#6D4C41] hover:bg-[#5D4037] text-white text-[11px] font-bold disabled:opacity-40"
                            title="Log usage deduction"
                          >
                            - Use
                          </button>
                          <button
                            onClick={() => openEditMaterialModal(m)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6]"
                            title="Edit material details"
                          >
                            <Edit2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tabbed History Logs */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setHistoryTab('inward')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
              historyTab === 'inward'
                ? 'bg-[#3E2723] text-white border-[#3E2723]'
                : 'bg-white text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
            }`}
          >
            Purchase / Inward History ({inwards.length})
          </button>
          <button
            onClick={() => setHistoryTab('usage')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
              historyTab === 'usage'
                ? 'bg-[#3E2723] text-white border-[#3E2723]'
                : 'bg-white text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
            }`}
          >
            Usage History ({usages.length})
          </button>
        </div>

        {historyTab === 'inward' ? (
          <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
            {inwards.length === 0 ? (
              <div className="p-10 text-center text-xs text-stone-500">
                No purchase / inward logs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      <th className="py-3 px-4">Code & Date</th>
                      <th className="py-3 px-4">Material</th>
                      <th className="py-3 px-4">Supplier / Bill #</th>
                      <th className="py-3 px-4 text-right">Qty</th>
                      <th className="py-3 px-4 text-right">Unit Cost</th>
                      <th className="py-3 px-4 text-right">Total Cost</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Recorded By</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA] text-xs">
                    {inwards.map((i) => (
                      <tr key={i.id} className="hover:bg-[#FAF7F2]/80">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-teal-700 block">
                            {i.inwardCode}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {new Date(i.purchaseDate).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#2C1A12]">
                          {i.material.materialName}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-stone-800">{i.supplierName}</p>
                          {(i.billNumber || i.notes) && (
                            <p className="text-[11px] text-stone-400">
                              {i.billNumber ? `Bill: ${i.billNumber}` : ''}{' '}
                              {i.notes ? `• ${i.notes}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-teal-700 whitespace-nowrap">
                          +{i.quantityPurchased} {i.material.unit}
                        </td>
                        <td className="py-3.5 px-4 text-right text-stone-600 whitespace-nowrap">
                          {formatCurrency(i.unitCost)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-[#2C1A12] whitespace-nowrap">
                          {formatCurrency(i.totalCost)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getStatusBadge(i.paymentStatus)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#3E2723]/10 text-[#3E2723] font-bold text-[11px]">
                            {i.recordedBy}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setInwardToDelete(i)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0]"
                            title="Delete purchase record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
            {usages.length === 0 ? (
              <div className="p-10 text-center text-xs text-stone-500">
                No material usage logs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      <th className="py-3 px-4">Code & Date</th>
                      <th className="py-3 px-4">Material</th>
                      <th className="py-3 px-4 text-right">Qty Used</th>
                      <th className="py-3 px-4">Used For (Batch / Purpose)</th>
                      <th className="py-3 px-4">Worker</th>
                      <th className="py-3 px-4 text-right">Remaining After</th>
                      <th className="py-3 px-4">Recorded By</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA] text-xs">
                    {usages.map((u) => (
                      <tr key={u.id} className="hover:bg-[#FAF7F2]/80">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-[#6D4C41] block">
                            {u.usageCode}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {new Date(u.usageDate).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#2C1A12]">
                          {u.material.materialName}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-[#B84A39] whitespace-nowrap">
                          -{u.quantityUsed} {u.material.unit}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-stone-800">{u.usedFor}</p>
                          {u.notes && <p className="text-[11px] text-stone-400">{u.notes}</p>}
                        </td>
                        <td className="py-3.5 px-4 text-stone-700">
                          {u.usedByWorker || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-[#2C1A12] whitespace-nowrap">
                          {u.remainingAfter} {u.material.unit}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#3E2723]/10 text-[#3E2723] font-bold text-[11px]">
                            {u.recordedBy}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setUsageToDelete(u)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0]"
                            title="Delete usage & restore stock"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Log Purchase (Inward) Modal */}
      <Modal
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        title="Log Material Purchase (Inward Stock)"
        subtitle="Add inward stock from a supplier to an existing or new raw material"
        maxWidth="xl"
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          {purchaseError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {purchaseError}
            </div>
          )}

          {materials.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Select Existing Material (or leave blank to add a new material)
              </label>
              <select
                value={purchaseForm.materialId}
                onChange={(e) => handleMaterialDropdownInPurchase(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="">+ Add New Raw Material</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.materialName} ({m.currentStock} {m.unit} available)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Material Name *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(purchaseForm.materialId)}
                value={purchaseForm.materialName}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, materialName: e.target.value })
                }
                placeholder="e.g. Rexine, EVA Sheet, Sole"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs disabled:bg-stone-100 focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Category</label>
              <select
                disabled={Boolean(purchaseForm.materialId)}
                value={purchaseForm.category}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white disabled:bg-stone-100"
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Unit *</label>
              <select
                disabled={Boolean(purchaseForm.materialId)}
                value={purchaseForm.unit}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white disabled:bg-stone-100"
              >
                {MATERIAL_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Supplier Name (From Whom) *
              </label>
              <input
                type="text"
                required
                value={purchaseForm.supplierName}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, supplierName: e.target.value })
                }
                placeholder="e.g. Shree Leather Traders"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Supplier Contact (Optional)
              </label>
              <input
                type="text"
                value={purchaseForm.supplierContact}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, supplierContact: e.target.value })
                }
                placeholder="+91 98200 12345"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Bill / Invoice #
              </label>
              <input
                type="text"
                value={purchaseForm.billNumber}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, billNumber: e.target.value })
                }
                placeholder="BILL-4412"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Qty Purchased ({purchaseForm.unit}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={purchaseForm.quantityPurchased}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, quantityPurchased: e.target.value })
                }
                placeholder="e.g. 100"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Unit Cost (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={purchaseForm.unitCost}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, unitCost: e.target.value })}
                placeholder="e.g. 180"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Auto Total Cost
              </label>
              <div className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs font-black text-[#2C1A12]">
                {formatCurrency(autoPurchaseTotal)}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Low-Stock Alert At
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={Boolean(purchaseForm.materialId)}
                value={purchaseForm.lowStockThreshold}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, lowStockThreshold: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs disabled:bg-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Purchase Date *
              </label>
              <input
                type="date"
                required
                value={purchaseForm.purchaseDate}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, purchaseDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Payment Status
              </label>
              <select
                value={purchaseForm.paymentStatus}
                onChange={(e) =>
                  setPurchaseForm({
                    ...purchaseForm,
                    paymentStatus: e.target.value as PurchasePaymentStatus,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white"
              >
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Recorded By (Admin) *
              </label>
              <select
                value={purchaseForm.recordedBy}
                onChange={(e) =>
                  setPurchaseForm({
                    ...purchaseForm,
                    recordedBy: e.target.value as AdminName,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white"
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
              value={purchaseForm.notes}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
              placeholder="Grade, color, thickness, or delivery notes"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setIsPurchaseModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPurchase}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {savingPurchase ? 'Saving...' : 'Save Inward Purchase'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Log Usage Modal */}
      <Modal
        isOpen={isUsageModalOpen}
        onClose={() => setIsUsageModalOpen(false)}
        title="Log Material Usage (Production Consumption)"
        subtitle="Deducts stock automatically and records batch/purpose & worker"
      >
        <form onSubmit={handleSaveUsage} className="space-y-4">
          {usageError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {usageError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Raw Material *
            </label>
            <select
              required
              value={usageForm.materialId}
              onChange={(e) => setUsageForm({ ...usageForm, materialId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.materialName} — Available: {m.currentStock} {m.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Quantity Used ({selectedUsageMaterial?.unit || 'units'}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={selectedUsageMaterial?.currentStock}
                required
                value={usageForm.quantityUsed}
                onChange={(e) => setUsageForm({ ...usageForm, quantityUsed: e.target.value })}
                placeholder="e.g. 15"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
              {selectedUsageMaterial && (
                <p className="text-[11px] text-stone-500 mt-1">
                  Available: <strong>{selectedUsageMaterial.currentStock} {selectedUsageMaterial.unit}</strong>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Usage Date *
              </label>
              <input
                type="date"
                required
                value={usageForm.usageDate}
                onChange={(e) => setUsageForm({ ...usageForm, usageDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Used For (Batch / Order / Department) *
            </label>
            <input
              type="text"
              required
              value={usageForm.usedFor}
              onChange={(e) => setUsageForm({ ...usageForm, usedFor: e.target.value })}
              placeholder="e.g. Batch #42 — Formal Loafers Cutting Dept"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Used By Worker (Optional)
              </label>
              {workers.length > 0 ? (
                <select
                  value={usageForm.workerId}
                  onChange={(e) => {
                    const w = workers.find((x) => x.id === e.target.value);
                    setUsageForm({
                      ...usageForm,
                      workerId: e.target.value,
                      usedByWorker: w ? w.name : '',
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white"
                >
                  <option value="">-- Optional --</option>
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.roleOrWorkType})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={usageForm.usedByWorker}
                  onChange={(e) =>
                    setUsageForm({ ...usageForm, usedByWorker: e.target.value })
                  }
                  placeholder="Worker name"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Recorded By (Admin) *
              </label>
              <select
                value={usageForm.recordedBy}
                onChange={(e) =>
                  setUsageForm({
                    ...usageForm,
                    recordedBy: e.target.value as AdminName,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white"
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
              value={usageForm.notes}
              onChange={(e) => setUsageForm({ ...usageForm, notes: e.target.value })}
              placeholder="Wastage or production remarks"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setIsUsageModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUsage}
              className="px-5 py-2 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {savingUsage ? 'Recording...' : 'Record Usage'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Material Metadata Modal */}
      <Modal
        isOpen={Boolean(editingMaterial)}
        onClose={() => setEditingMaterial(null)}
        title={`Edit Material — ${editingMaterial?.materialName}`}
        subtitle="Update material details, supplier, or low-stock alert threshold"
      >
        <form onSubmit={handleSaveEditMaterial} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Material Name *
              </label>
              <input
                type="text"
                required
                value={editMatForm.materialName}
                onChange={(e) =>
                  setEditMatForm({ ...editMatForm, materialName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Low-Stock Threshold *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={editMatForm.lowStockThreshold}
                onChange={(e) =>
                  setEditMatForm({ ...editMatForm, lowStockThreshold: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Supplier Name *
              </label>
              <input
                type="text"
                required
                value={editMatForm.supplierName}
                onChange={(e) =>
                  setEditMatForm({ ...editMatForm, supplierName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Supplier Contact
              </label>
              <input
                type="text"
                value={editMatForm.supplierContact}
                onChange={(e) =>
                  setEditMatForm({ ...editMatForm, supplierContact: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setEditingMaterial(null)}
              className="px-4 py-2 rounded-xl border border-[#E6DDD0] text-xs font-bold text-stone-600 hover:bg-[#F5EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingMat}
              className="px-5 py-2 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {savingMat ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(inwardToDelete)}
        onClose={() => setInwardToDelete(null)}
        onConfirm={handleDeleteInward}
        title="Delete Purchase Record"
        itemType="purchase log"
        itemName={inwardToDelete?.material.materialName}
        itemId={inwardToDelete?.inwardCode}
        warningText="Deleting this inward purchase deducts the purchased quantity back from available stock."
        isDeleting={isDeleting}
      />

      <DeleteConfirmationModal
        isOpen={Boolean(usageToDelete)}
        onClose={() => setUsageToDelete(null)}
        onConfirm={handleDeleteUsage}
        title="Delete Usage Record"
        itemType="usage log"
        itemName={usageToDelete?.material.materialName}
        itemId={usageToDelete?.usageCode}
        warningText="Deleting this usage entry restores the consumed quantity back to available stock."
        isDeleting={isDeleting}
      />
    </div>
  );
};
