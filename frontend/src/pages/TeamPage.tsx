import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Edit2,
  Trash2,
  Shield,
  Lock,
  Power,
  Mail,
  Phone,
} from 'lucide-react';
import { api } from '../services/api';
import { Role, User } from '../types';
import { getStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DeleteConfirmationModal } from '../components/ui/DeleteConfirmationModal';
import { useAuth } from '../context/AuthContext';

const emptyMemberForm = {
  name: '',
  email: '',
  password: '',
  role: 'STAFF' as Role,
  phone: '',
  active: true,
};

export const TeamPage: React.FC = () => {
  const { user: currentUser, isAdmin } = useAuth();
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<User | null>(null);
  const [form, setForm] = useState(emptyMemberForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete state
  const [memberToDelete, setMemberToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadTeam();
  }, [statusFilter, searchQuery]);

  const loadTeam = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.getTeam(params);
      if (res.success) setMembers(res.team || []);
    } catch (err) {
      console.error('Failed to load team:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    if (!isAdmin) return;
    setEditingMember(null);
    setForm(emptyMemberForm);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (member: User) => {
    if (!isAdmin) return;
    setEditingMember(member);
    setForm({
      name: member.name,
      email: member.email,
      password: '',
      role: member.role,
      phone: member.phone || '',
      active: member.active,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setFormError(null);
    setSaving(true);
    try {
      if (editingMember) {
        await api.updateTeamMember(editingMember.id, {
          name: form.name,
          email: form.email,
          password: form.password || undefined,
          role: form.role,
          phone: form.phone || null,
          active: form.active,
        });
      } else {
        await api.createTeamMember({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          phone: form.phone || null,
          active: form.active,
        });
      }
      setIsModalOpen(false);
      await loadTeam();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save team member');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member: User) => {
    if (!isAdmin) return;
    try {
      const res = await api.toggleTeamMemberStatus(member.id, !member.active);
      if (res.success) {
        await loadTeam();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update member status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!memberToDelete || !isAdmin) return;
    setIsDeleting(true);
    try {
      await api.deleteTeamMember(memberToDelete.id);
      setMemberToDelete(null);
      await loadTeam();
    } catch (err: any) {
      alert(err.message || 'Failed to remove team member');
    } finally {
      setIsDeleting(false);
    }
  };

  const activeCount = members.filter((m) => m.active).length;
  const adminCount = members.filter((m) => m.role === 'ADMIN').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-[#2C1A12] flex items-center gap-2">
            <Shield size={20} className="text-[#8D5B4C]" />
            Team Management
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {members.length} members listed • {activeCount} active • {adminCount} admin
            {adminCount === 1 ? '' : 's'}
          </p>
        </div>

        {isAdmin ? (
          <button
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4C41] hover:bg-[#5D4037] text-white text-xs font-bold shadow-md shadow-[#3E2723]/15 transition-all"
          >
            <UserPlus size={16} />
            <span>Add Team Member</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <Lock size={14} />
            <span>Read-Only (Admin required to edit)</span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                statusFilter === st
                  ? 'bg-[#3E2723] text-white border-[#3E2723]'
                  : 'bg-[#FAF7F2] text-stone-600 border-[#E6DDD0] hover:bg-[#F5EFE6]'
              }`}
            >
              {st === 'ALL' ? 'All Members' : st === 'ACTIVE' ? 'Active' : 'Inactive'}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="absolute left-3.5 top-2.5 text-stone-400" size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E6DDD0] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C]"
          />
        </div>
      </div>

      {/* Team Table */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-stone-400">Loading team directory...</div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-bold text-[#2C1A12]">No team members found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E6DDD0] text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4">Email / Login ID</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Assigned Leads</th>
                  {isAdmin && <th className="py-3.5 px-4 text-right">Admin Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-xs">
                {members.map((member) => {
                  const isSelf = member.id === currentUser?.id;
                  return (
                    <tr key={member.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#F5EFE6] text-[#5D4037] border border-[#D6C7B2] font-bold flex items-center justify-center shrink-0">
                            {member.name[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-[#2C1A12]">
                              {member.name}
                              {isSelf && (
                                <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-[#F5EFE6] text-[#5D4037] border border-[#D6C7B2]">
                                  You
                                </span>
                              )}
                            </p>
                            {member.phone && (
                              <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                                <Phone size={10} />
                                {member.phone}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 text-stone-700 font-medium">
                          <Mail size={13} className="text-stone-400" />
                          {member.email}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(member.role)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(member.active ? 'ACTIVE' : 'INACTIVE')}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-bold text-stone-700">
                        {member._count?.assignedLeads ?? 0}
                      </td>
                      {isAdmin && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditModal(member)}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-[#6D4C41] hover:bg-[#F5EFE6] transition-colors"
                              title="Edit member"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              onClick={() => handleToggleStatus(member)}
                              disabled={isSelf}
                              className={`p-1.5 rounded-lg transition-colors disabled:opacity-30 ${
                                member.active
                                  ? 'text-amber-700 hover:bg-amber-50'
                                  : 'text-teal-700 hover:bg-teal-50'
                              }`}
                              title={member.active ? 'Deactivate member' : 'Activate member'}
                            >
                              <Power size={15} />
                            </button>
                            <button
                              onClick={() => setMemberToDelete(member)}
                              disabled={isSelf}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-[#B84A39] hover:bg-[#FDF2F0] transition-colors disabled:opacity-30"
                              title="Remove member"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingMember ? `Edit Member — ${editingMember.name}` : 'Add New Team Member'}
        subtitle="Admin-controlled user credentials, role, and active status"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Priya Nair"
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Email / Login ID *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@footflow.in"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98200 12345"
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              {editingMember ? 'New Password (Leave blank to keep existing)' : 'Password *'}
            </label>
            <input
              type="password"
              required={!editingMember}
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={editingMember ? 'Optional reset password' : 'Minimum 6 characters'}
              className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Status *</label>
              <select
                value={form.active ? 'ACTIVE' : 'INACTIVE'}
                onChange={(e) => setForm({ ...form, active: e.target.value === 'ACTIVE' })}
                className="w-full px-3 py-2 rounded-xl border border-[#D6C7B2] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#8D5B4C]"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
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
              {saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Create Member'}
            </button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(memberToDelete)}
        onClose={() => setMemberToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Remove Team Member"
        itemType="team member"
        itemName={memberToDelete?.name}
        itemId={memberToDelete?.email}
        warningText="Removing this team member permanently deletes their login account. Any leads assigned to them will become unassigned."
        isDeleting={isDeleting}
      />
    </div>
  );
};
