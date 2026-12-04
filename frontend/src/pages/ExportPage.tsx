import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Users,
  IndianRupee,
  Shield,
  CheckCircle2,
  AlertCircle,
  Table,
} from 'lucide-react';
import { api } from '../services/api';
import { ExportPreviewResponse, ExportPreviewDataset } from '../types';

export const ExportPage: React.FC = () => {
  const [preview, setPreview] = useState<ExportPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Filters per dataset
  const [leadStatus, setLeadStatus] = useState('ALL');
  const [leadFrom, setLeadFrom] = useState('');
  const [leadTo, setLeadTo] = useState('');

  const [accountType, setAccountType] = useState('ALL');
  const [accountFrom, setAccountFrom] = useState('');
  const [accountTo, setAccountTo] = useState('');

  const [teamStatus, setTeamStatus] = useState('ALL');

  useEffect(() => {
    loadPreview();
  }, [leadStatus, leadFrom, leadTo, accountType, accountFrom, accountTo, teamStatus]);

  const loadPreview = async () => {
    setLoading(true);
    try {
      const res = await api.getExportPreview({
        leadStatus,
        leadFrom,
        leadTo,
        accountType,
        accountFrom,
        accountTo,
        teamStatus,
      });
      if (res.success) setPreview(res);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load export preview' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (
    key: string,
    fn: () => Promise<string>,
    label: string
  ) => {
    if (downloading) return;
    setDownloading(key);
    setFeedback(null);
    try {
      const filename = await fn();
      setFeedback({
        type: 'success',
        message: `${label} exported cleanly as "${filename}" (UTF-8 BOM CSV for Excel & Google Sheets).`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || `Failed to export ${label}` });
    } finally {
      setDownloading(null);
    }
  };

  const renderDatasetPreview = (dataset?: ExportPreviewDataset) => {
    if (!dataset) return null;
    return (
      <div className="space-y-3 pt-3 border-t border-[#E6DDD0]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700">
            <Table size={14} className="text-[#8D5B4C]" />
            Matching Rows: <span className="text-[#3E2723]">{dataset.rowCount}</span>
          </span>
          <span className="text-[11px] text-stone-400">
            {dataset.columns.length} columns • UTF-8 BOM (`\uFEFF`)
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {dataset.columns.map((col) => (
            <span
              key={col}
              className="px-2 py-0.5 rounded-md bg-[#F5EFE6] text-[#5D4037] text-[11px] font-medium"
            >
              {col}
            </span>
          ))}
        </div>

        {dataset.sampleRows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-[#E6DDD0]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-stone-500 font-bold">
                  {dataset.columns.map((c) => (
                    <th key={c} className="py-2 px-3 whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA]">
                {dataset.sampleRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#FAF7F2]">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2 px-3 whitespace-nowrap max-w-[180px] truncate text-stone-700"
                      >
                        {String(cell ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-stone-400 italic py-2">
            No matching rows for the selected filters.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12] flex items-center gap-2">
            <FileSpreadsheet size={20} className="text-[#8D5B4C]" />
            CSV Data Export Utility
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Download UTF-8 BOM formatted `.csv` files compatible with Microsoft Excel and Google
            Sheets.
          </p>
        </div>
        <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-[#F5EFE6] text-[#5D4037] border border-[#D6C7B2]">
          Excel & Google Sheets Ready (UTF-8 BOM)
        </span>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-800'
              : 'bg-[#FDF2F0] border-[#F2CFC9] text-[#B84A39]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0" />
          ) : (
            <AlertCircle size={16} className="shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Leads Export Card */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5EFE6] text-[#6D4C41] flex items-center justify-center shrink-0">
              <Users size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#2C1A12]">Leads Data</h3>
              <p className="text-xs text-stone-500">
                Export customer enquiries with optional status and date range filters.
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              handleDownload(
                'leads',
                () =>
                  api.downloadLeadsCsv({
                    status: leadStatus,
                    from: leadFrom,
                    to: leadTo,
                  }),
                'Leads Data'
              )
            }
            disabled={downloading === 'leads' || loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
          >
            <Download size={15} />
            <span>{downloading === 'leads' ? 'Exporting...' : 'Download Leads CSV'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">Status</label>
            <select
              value={leadStatus}
              onChange={(e) => setLeadStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">New</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="CONVERTED">Converted</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">From Date</label>
            <input
              type="date"
              value={leadFrom}
              onChange={(e) => setLeadFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">To Date</label>
            <input
              type="date"
              value={leadTo}
              onChange={(e) => setLeadTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>
        </div>

        {renderDatasetPreview(preview?.leads)}
      </div>

      {/* 2. Accounts / Transactions Export Card */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <IndianRupee size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#2C1A12]">
                Accounts / Transactions Data
              </h3>
              <p className="text-xs text-stone-500">
                Export All entries, Revenue only, or Expenses only with optional date range.
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              handleDownload(
                'accounts',
                () =>
                  api.downloadAccountsCsv({
                    type: accountType,
                    from: accountFrom,
                    to: accountTo,
                  }),
                'Accounts Data'
              )
            }
            disabled={downloading === 'accounts' || loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
          >
            <Download size={15} />
            <span>
              {downloading === 'accounts' ? 'Exporting...' : 'Download Accounts CSV'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">Entry Type</label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            >
              <option value="ALL">All (Revenue & Expenses)</option>
              <option value="REVENUE">Revenue Only</option>
              <option value="EXPENSE">Expenses Only</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">From Date</label>
            <input
              type="date"
              value={accountFrom}
              onChange={(e) => setAccountFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-stone-500 mb-1">To Date</label>
            <input
              type="date"
              value={accountTo}
              onChange={(e) => setAccountTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>
        </div>

        {renderDatasetPreview(preview?.accounts)}
      </div>

      {/* 3. Team Directory Export Card */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Shield size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#2C1A12]">Team Directory</h3>
              <p className="text-xs text-stone-500">
                Export team members, roles, active status, and assigned lead counts.
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              handleDownload(
                'team',
                () => api.downloadTeamCsv({ status: teamStatus }),
                'Team Directory'
              )
            }
            disabled={downloading === 'team' || loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-sm disabled:opacity-50"
          >
            <Download size={15} />
            <span>{downloading === 'team' ? 'Exporting...' : 'Download Team CSV'}</span>
          </button>
        </div>

        <div className="sm:w-64">
          <label className="block text-[11px] font-bold text-stone-500 mb-1">Member Status</label>
          <select
            value={teamStatus}
            onChange={(e) => setTeamStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DDD0] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
          >
            <option value="ALL">All Members</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>

        {renderDatasetPreview(preview?.team)}
      </div>
    </div>
  );
};
