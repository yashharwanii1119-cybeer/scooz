import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Clock,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Wallet,
  Package,
  Calendar,
  RefreshCw,
  ArrowRight,
  Activity,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '../services/api';
import { DashboardStatsResponse } from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const { user, activeAdmin } = useAuth();
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeFilter, setTimeFilter] = useState('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  useEffect(() => {
    if (timeFilter !== 'CUSTOM') {
      loadStats();
    }
  }, [timeFilter]);

  const loadStats = async () => {
    if (!data) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const params: Record<string, string> = {};
      if (timeFilter === 'THIS_MONTH' || timeFilter === 'THIS_QUARTER') {
        params.timeFilter = timeFilter;
      } else if (timeFilter === 'CUSTOM') {
        if (customFrom) params.from = customFrom;
        if (customTo) params.to = customTo;
      }
      const res = await api.getDashboardStats(params);
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const formatYAxisInr = (val: number) => {
    if (!val) return '₹0';
    return `₹${new Intl.NumberFormat('en-IN', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(val)}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-[#EFE7DA] rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, idx) => (
            <div key={idx} className="h-32 bg-[#EFE7DA] rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-[#EFE7DA] rounded-2xl" />
          <div className="h-80 bg-[#EFE7DA] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-[#E6DDD0] shadow-sm">
        <AlertTriangle size={36} className="mx-auto text-amber-600 mb-3" />
        <h3 className="text-base font-bold text-[#2C1A12]">Dashboard Unavailable</h3>
        <p className="text-xs text-stone-500 mt-1">
          Could not retrieve operational metrics. Please try refreshing.
        </p>
        <button
          onClick={loadStats}
          className="mt-4 px-4 py-2 bg-[#6D4C41] hover:bg-[#5D4037] text-white rounded-xl text-xs font-bold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, lowStockMaterials, charts, recentActivity, recentLeads } = data;
  const pieData = charts.leadStatusBreakdown.filter((item) => item.count > 0);

  return (
    <div className="space-y-6">
      {/* Executive Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black text-[#2C1A12] tracking-tight">
              Executive Operations Overview
            </h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5EFE6] text-[#5D4037] border border-[#D6C7B2] uppercase">
              ADMIN: {activeAdmin || user?.name}
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Live status across enquiries, revenue & expenses, labour payouts, and raw material stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] border border-[#E6DDD0] px-3 py-1.5 rounded-xl">
            <Calendar size={14} className="text-stone-400" />
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
              className="text-xs font-semibold bg-transparent text-stone-700 focus:outline-none"
            >
              <option value="ALL">All Time</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="THIS_QUARTER">This Quarter</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
          </div>

          {timeFilter === 'CUSTOM' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadStats();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-xl border border-[#D6C7B2]"
              />
              <span className="text-xs text-stone-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-xl border border-[#D6C7B2]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#6D4C41] text-white text-xs font-bold hover:bg-[#5D4037]"
              >
                Apply
              </button>
            </form>
          )}

          <button
            onClick={loadStats}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6DDD0] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-stone-700 transition-colors"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 8 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Leads */}
        <Link
          to="/leads"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-[#8D5B4C] hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Leads
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#F5EFE6] text-[#6D4C41] flex items-center justify-center">
              <Users size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2C1A12] mt-2">{kpis.totalLeads}</p>
          <div className="flex items-center justify-between mt-2 text-xs">
            <span className="text-teal-700 font-semibold">
              {kpis.convertedLeads} converted ({kpis.conversionRate}%)
            </span>
            <ArrowRight
              size={14}
              className="text-stone-400 group-hover:translate-x-0.5 transition-transform"
            />
          </div>
        </Link>

        {/* Active / Pending Enquiries */}
        <Link
          to="/leads"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-amber-400 hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Pending Enquiries
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2C1A12] mt-2">
            {kpis.activePendingEnquiries}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            {kpis.newLeads} New • {kpis.inProgressLeads} In Progress
          </p>
        </Link>

        {/* Total Revenue */}
        <Link
          to="/accounts"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-teal-400 hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <TrendingUp size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">
            {formatCurrency(kpis.totalRevenue)}
          </p>
          <p className="text-xs text-stone-500 mt-2">Recorded inflow across accounts</p>
        </Link>

        {/* Total Expenses */}
        <Link
          to="/accounts"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-[#D98B7E] hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Expenses
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] text-[#B84A39] flex items-center justify-center">
              <TrendingDown size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#B84A39] mt-2">
            {formatCurrency(kpis.totalExpenses)}
          </p>
          <p className="text-xs text-stone-500 mt-2">Operational & vendor payouts</p>
        </Link>

        {/* Net Balance */}
        <Link
          to="/accounts"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-[#8D5B4C] hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Net Balance
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#3E2723]/10 text-[#3E2723] flex items-center justify-center">
              <IndianRupee size={18} />
            </div>
          </div>
          <p
            className={`text-2xl font-black mt-2 ${
              kpis.netBalance >= 0 ? 'text-[#3E2723]' : 'text-[#B84A39]'
            }`}
          >
            {formatCurrency(kpis.netBalance)}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            {kpis.totalEntries} ledger entries tracked
          </p>
        </Link>

        {/* Labour & Team Payouts */}
        <Link
          to="/team"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-[#8D5B4C] hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Labour & Team Payouts
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#F5EFE6] text-[#5D4037] flex items-center justify-center">
              <Wallet size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-[#2C1A12] mt-2">
            {formatCurrency(kpis.totalLabourPaid)}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            {kpis.activeWorkersCount} workers • Advances: {formatCurrency(kpis.totalLabourAdvances)}
          </p>
        </Link>

        {/* Raw Material Stock Value */}
        <Link
          to="/materials"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-teal-400 hover:bg-[#FCFBF8] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Raw Material Stock Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Package size={18} />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">
            {formatCurrency(kpis.totalStockValue)}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            {kpis.totalMaterialsCount} material{kpis.totalMaterialsCount === 1 ? '' : 's'} tracked
          </p>
        </Link>

        {/* Low-Stock Alerts */}
        <Link
          to="/materials"
          className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm hover:border-amber-400 hover:bg-[#FCFBF8] transition-all group"
        >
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
              kpis.lowStockCount > 0 ? 'text-[#B84A39]' : 'text-[#2C1A12]'
            }`}
          >
            {kpis.lowStockCount}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            {kpis.lowStockCount > 0 ? 'Items needing reorder' : 'All stock levels healthy'}
          </p>
        </Link>
      </div>

      {/* Charts & Operational Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Revenue vs Expenses Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#2C1A12] flex items-center gap-2">
                <BarChart3 size={16} className="text-[#8D5B4C]" />
                Revenue vs Expenses (Last 6 Months)
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Monthly cashflow health at a glance
              </p>
            </div>
            <Link
              to="/accounts"
              className="text-xs font-bold text-[#6D4C41] hover:underline flex items-center gap-1"
            >
              Open Ledger <ArrowRight size={13} />
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyTrend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B84A39" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#B84A39" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DDD0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#78716C' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#78716C' }}
                  tickFormatter={formatYAxisInr}
                  width={68}
                />
                <Tooltip
                  formatter={(value: any) => formatCurrency(Number(value))}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E6DDD0',
                    backgroundColor: '#FFFDF9',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#B84A39"
                  strokeWidth={2}
                  fill="url(#expGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Enquiry Pipeline Health */}
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#2C1A12]">Lead Pipeline Health</h3>
              <Link
                to="/leads"
                className="text-xs font-bold text-[#6D4C41] hover:underline"
              >
                View All
              </Link>
            </div>
            {pieData.length > 0 ? (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E6DDD0',
                        backgroundColor: '#FFFDF9',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-xs text-stone-400">
                No lead data in selected period
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E6DDD0]">
            {charts.leadStatusBreakdown.map((item) => {
              const pct =
                kpis.totalLeads > 0 ? Math.round((item.count / kpis.totalLeads) * 100) : 0;
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">{item.label}</span>
                    <span className="font-bold text-[#2C1A12]">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#F5EFE6] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Low-Stock Materials Alert + Live Activity Feed + Latest Enquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Low-Stock Raw Materials Widget */}
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#2C1A12] flex items-center gap-2">
              <Package size={16} className="text-[#8D5B4C]" />
              Raw Material Alerts
            </h3>
            <Link
              to="/materials"
              className="text-xs font-bold text-[#6D4C41] hover:underline flex items-center gap-1"
            >
              Stock <ArrowRight size={13} />
            </Link>
          </div>
          {lowStockMaterials.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              No low-stock materials right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lowStockMaterials.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2C1A12] truncate">
                      {m.materialName}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">
                      Supplier: {m.supplierName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-black text-[#B84A39] block">
                      {m.currentStock} {m.unit}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      Min: {m.lowStockThreshold}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#2C1A12] flex items-center gap-2">
              <Activity size={16} className="text-[#8D5B4C]" />
              Live Working Status Feed
            </h3>
            <span className="text-[11px] font-semibold text-[#5D4037] bg-[#F5EFE6] px-2.5 py-0.5 rounded-full">
              Real-time Log
            </span>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              No recent activity recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2C1A12]">
                      {act.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-stone-600 mt-0.5 break-words">
                      {act.details || act.entityType}
                    </p>
                    <p className="text-[11px] text-stone-400 mt-1">
                      {act.user?.name ? `${act.user.name} (${act.user.role})` : 'System'}
                    </p>
                  </div>
                  <span className="text-[10px] text-stone-400 whitespace-nowrap shrink-0">
                    {new Date(act.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Customer Enquiries */}
        <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#2C1A12] flex items-center gap-2">
              <IndianRupee size={16} className="text-[#8D5B4C]" />
              Latest Customer Enquiries
            </h3>
            <Link
              to="/leads"
              className="text-xs font-bold text-[#6D4C41] hover:underline flex items-center gap-1"
            >
              Manage Leads <ArrowRight size={13} />
            </Link>
          </div>
          {recentLeads.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">No enquiries logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-[#6D4C41]">
                        {lead.leadCode}
                      </span>
                      <p className="text-xs font-bold text-[#2C1A12] truncate">
                        {lead.customerName}
                      </p>
                    </div>
                    <p className="text-xs text-stone-500 truncate mt-0.5">
                      {lead.requirement}
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      Owner: {lead.assignedTo?.name || 'Unassigned'} • {lead.source}
                    </p>
                  </div>
                  <div className="shrink-0">{getStatusBadge(lead.status)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
