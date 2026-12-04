import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  Calendar,
  UserCheck,
  Filter,
} from 'lucide-react';
import { api } from '../services/api';
import { Lead, LeadStatus, User } from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeleteConfirmationModal } from '../components/ui/DeleteConfirmationModal';

const LEAD_STATUSES: LeadStatus[] = ['NEW', 'IN_PROGRESS', 'CONVERTED', 'CLOSED'];
const LEAD_SOURCES = [
  'Direct Inquiry',
  'Website',
  'Referral',
  'Phone Call',
  'Walk-in',
  'Social Media',
];

const emptyForm = {
  customerName: '',
  contactInfo: '',
  requirement: '',
  source: 'Direct Inquiry',
  status: 'NEW' as LeadStatus,
  assignedToId: '',
  enquiryDate: new Date().toISOString().split('T')[0],
  notes: '',
};

export const LeadsPage: React.FC = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [teamMembers, setTeamMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [assignedFilter, setAssignedFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete state
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadTeam();
  }, []);

  useEffect(() => {
    loadLeads();
  }, [statusFilter, assignedFilter, searchQuery]);

  const loadTeam = async () => {
    try {
      const res = await api.getTeam({ status: 'ACTIVE' });
      if (res.success) setTeamMembers(res.team || []);
    } catch (err) {
      console.error('Failed to load team members:', err);
    }
  };

  const loadLeads = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (assignedFilter !== 'ALL') params.assignedToId = assignedFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.getLeads(params);
      if (res.success) setLeads(res.leads || []);
    } catch (err) {
      console.error('Failed to load leads:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingLead(null);
    setForm({
      ...emptyForm,
      enquiryDate: new Date().toISOString().split('T')[0],
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
      customerName: lead.customerName,
      contactInfo: lead.contactInfo,
      requirement: lead.requirement,
      source: lead.source || 'Direct Inquiry',
      status: lead.status,
      assignedToId: lead.assignedToId || '',
      enquiryDate: lead.enquiryDate
        ? new Date(lead.enquiryDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      notes: lead.notes || '',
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
        assignedToId: form.assignedToId || null,
      };
      if (editingLead) {
        await api.updateLead(editingLead.id, payload);
      } else {
        await api.createLead(payload);
      }
      setIsModalOpen(false);
      await loadLeads();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save enquiry');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    try {
      const res = await api.updateLeadStatus(leadId, newStatus);
      if (res.success) {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteLead(leadToDelete.id);
      setLeadToDelete(null);
      await loadLeads();
    } catch (err: any) {
      alert(err.message || 'Failed to delete enquiry');
    } finally {
      setIsDeleting(false);
    }
  };

  const counts = {
    ALL: leads.length,
    NEW: leads.filter((l) => l.status === 'NEW').length,
    IN_PROGRESS: leads.filter((l) => l.status === 'IN_PROGRESS').length,
    CONVERTED: leads.filter((l) => l.status === 'CONVERTED').length,
    CLOSED: leads.filter((l) => l.status === 'CLOSED').length,
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12]">Customer Enquiries</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Track incoming enquiries, assign team owners, and update conversion status.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-md shadow-[#3E2723]/15 transition-all"
        >
          <Plus size={16} />
          <span>New Enquiry</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', ...LEAD_STATUSES] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                statusFilter === status
                  ? 'bg-[#3E2723] text-white border-[#3E2723]'
                  : 'bg-[#FAF7F2] text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
              }`}
            >
              {status.replace(/_/g, ' ')}
              {statusFilter === 'ALL' && ` (${counts[status]})`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3.5 top-2.5 text-stone-400" size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by customer name, contact, requirement, source, or lead code..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C]"
            />
          </div>

          <div className="relative flex items-center">
            <Filter className="absolute left-3 text-stone-400 pointer-events-none" size={14} />
            <select
              value={assignedFilter}
              onChange={(e) => setAssignedFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6DDD0] text-xs font-semibold text-stone-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C]"
            >
              <option value="ALL">All Assigned Members</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-stone-400">Loading enquiries...</div>
        ) : leads.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-bold text-[#2C1A12]">No enquiries match your filters</p>
            <p className="text-xs text-stone-500 mt-1">
              Adjust your search/filters or add a new customer enquiry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3.5 px-4">Code & Date</th>
                  <th className="py-3.5 px-4">Customer & Contact</th>
                  <th className="py-3.5 px-4">Requirement</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-4">Assigned To</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-xs">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#6D4C41] block">
                        {lead.leadCode}
                      </span>
                      <span className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                        <Calendar size={11} />
                        {new Date(lead.enquiryDate).toLocaleDateString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#2C1A12]">{lead.customerName}</p>
                      <p className="text-[11px] text-stone-500 flex items-center gap-1 mt-0.5">
                        <Phone size={11} className="shrink-0" />
                        <span>{lead.contactInfo}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-stone-700 font-medium line-clamp-2">
                        {lead.requirement}
                      </p>
                      {lead.notes && (
                        <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                          {lead.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F5EFE6] text-[#5D4037] font-semibold text-[11px]">
                        {lead.source}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-stone-700 font-medium">
                        <UserCheck size={13} className="text-[#8D5B4C]" />
                        {lead.assignedTo?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(lead.status)}
                        <select
                          aria-label={`Change status for ${lead.customerName}`}
                          value={lead.status}
                          onChange={(e) =>
                            handleQuickStatusChange(lead.id, e.target.value as LeadStatus)
                          }
                          className="text-[11px] font-semibold border border-[#E6DDD0] rounded-lg px-2 py-1 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
                        >
                          {LEAD_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(lead)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6] transition-colors"
                          title="Edit enquiry"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => setLeadToDelete(lead)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0] transition-colors"
                          title="Delete enquiry"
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

      {/* Add / Edit Enquiry Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLead ? `Edit Enquiry (${editingLead.leadCode})` : 'New Customer Enquiry'}
        subtitle="Capture enquiry details, source, status, and assigned team member"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="e.g. Apex Retail Pvt Ltd"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Contact Info (Phone / Email) *
              </label>
              <input
                type="text"
                required
                value={form.contactInfo}
                onChange={(e) => setForm({ ...form, contactInfo: e.target.value })}
                placeholder="+91 98200 12345 / email"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Enquiry Details / Requirement *
            </label>
            <textarea
              required
              rows={3}
              value={form.requirement}
              onChange={(e) => setForm({ ...form, requirement: e.target.value })}
              placeholder="Describe what the customer is inquiring about..."
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                {LEAD_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Assigned Member
              </label>
              <select
                value={form.assignedToId}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Enquiry Date
              </label>
              <input
                type="date"
                value={form.enquiryDate}
                onChange={(e) => setForm({ ...form, enquiryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Follow-up notes or remarks"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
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
              {saving ? 'Saving...' : editingLead ? 'Update Enquiry' : 'Create Enquiry'}
            </button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(leadToDelete)}
        onClose={() => setLeadToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Customer Enquiry"
        itemType="enquiry"
        itemName={leadToDelete?.customerName}
        itemId={leadToDelete?.leadCode}
        isDeleting={isDeleting}
      />
    </div>
  );
};
