'use client';

import { useState } from 'react';
import { AdminUser, adminUsersApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { UserPlus, Trash2, Edit2 } from 'lucide-react';

const PRIMARY_ADMIN_EMAIL = 'cremojo.ind@gmail.com';

interface AdminUsersTabProps {
  admins: AdminUser[];
  currentAdminEmail?: string;
  onRefresh: () => void;
}

export default function AdminUsersTab({ admins, currentAdminEmail, onRefresh }: AdminUsersTabProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'super_admin' | 'admin' | 'operator'>('admin');
  const [submitting, setSubmitting] = useState(false);

  // Edit Admin Modal state
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'super_admin' | 'admin' | 'operator'>('admin');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditModal = (adm: AdminUser) => {
    setEditingAdmin(adm);
    setEditName(adm.name);
    setEditEmail(adm.email);
    setEditRole(adm.role);
    setEditStatus(adm.status);
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newName.trim()) {
      toast.error('Email dan nama wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      await adminUsersApi.create({
        email: newEmail.trim().toLowerCase(),
        name: newName.trim(),
        role: newRole,
      });
      toast.success('Admin baru berhasil ditambahkan');
      setShowAddModal(false);
      setNewEmail('');
      setNewName('');
      setNewRole('admin');
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal menambahkan admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    if (!editName.trim() || !editEmail.trim()) {
      toast.error('Nama dan email wajib diisi');
      return;
    }

    const isPrimary = editingAdmin.email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
    const payload: { name: string; email?: string; role?: string; status?: string } = {
      name: editName.trim(),
    };
    if (!isPrimary) {
      payload.email = editEmail.trim().toLowerCase();
      payload.role = editRole;
      payload.status = editStatus;
    }

    setSavingEdit(true);
    try {
      await adminUsersApi.update(editingAdmin.id, payload);
      toast.success('Data admin berhasil diperbarui');
      setEditingAdmin(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal memperbarui data admin');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (admin: AdminUser) => {
    const nextStatus = admin.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await adminUsersApi.update(admin.id, { status: nextStatus });
      toast.success(`Status ${admin.name} diubah menjadi ${nextStatus === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal mengubah status');
    }
  };

  const handleChangeRole = async (admin: AdminUser, newRoleValue: string) => {
    try {
      await adminUsersApi.update(admin.id, { role: newRoleValue });
      toast.success(`Role ${admin.name} diperbarui`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal mengubah role');
    }
  };

  const handleDelete = async (admin: AdminUser) => {
    if (!confirm(`Hapus hak akses admin untuk "${admin.name}" (${admin.email})?`)) return;
    try {
      await adminUsersApi.delete(admin.id);
      toast.success('Admin berhasil dihapus');
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal menghapus admin');
    }
  };

  const editingIsPrimary = Boolean(
    editingAdmin && editingAdmin.email.toLowerCase() === PRIMARY_ADMIN_EMAIL
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Manajemen Admin
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar akun Google yang memiliki akses ke dashboard beserta perannya.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0051C3] hover:bg-[#0041A3] text-white text-xs font-medium rounded-md transition-colors shrink-0"
        >
          <UserPlus size={14} /> Tambah Admin
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4 w-12">Foto</th>
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Email Google</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Terdaftar</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Belum ada data admin terdaftar.
                  </td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const isCurrent = Boolean(
                    currentAdminEmail && adm.email.toLowerCase() === currentAdminEmail.toLowerCase()
                  );
                  const isPrimary = adm.email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
                  const isLastSuper =
                    adm.role === 'super_admin' &&
                    admins.filter((a) => a.role === 'super_admin').length <= 1;

                  return (
                    <tr key={adm.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                          {adm.avatar_url ? (
                            <img src={adm.avatar_url} alt={adm.name} className="w-full h-full object-cover" />
                          ) : (
                            adm.name.charAt(0).toUpperCase()
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{adm.name}</span>
                          {isPrimary && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-[#0051C3] border border-blue-200">
                              Utama
                            </span>
                          )}
                          {isCurrent && (
                            <span className="text-[11px] font-normal text-slate-400">(Anda)</span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 text-slate-600">{adm.email}</td>

                      <td className="py-2.5 px-4">
                        <select
                          value={adm.role}
                          onChange={(e) => handleChangeRole(adm, e.target.value)}
                          disabled={isPrimary || isLastSuper}
                          className="px-2 py-1 border border-slate-300 rounded text-xs bg-white text-slate-800 disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                        >
                          <option value="super_admin">Super Admin</option>
                          <option value="admin">Admin</option>
                          <option value="operator">Operator</option>
                        </select>
                      </td>

                      <td className="py-2.5 px-4">
                        <button
                          onClick={() => handleToggleStatus(adm)}
                          disabled={isPrimary}
                          className="disabled:cursor-not-allowed"
                        >
                          {adm.status === 'ACTIVE' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                              Nonaktif
                            </span>
                          )}
                        </button>
                      </td>

                      <td className="py-2.5 px-4 text-slate-500">
                        {new Date(adm.created_at).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditModal(adm)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Edit admin"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(adm)}
                            disabled={isCurrent || isPrimary}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title={isPrimary ? 'Admin utama tidak dapat dihapus' : 'Hapus admin'}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Admin Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 w-full max-w-md shadow-lg">
            <h3 className="text-sm font-semibold text-slate-900">Tambah Admin Baru</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Masukkan email akun Google yang akan diizinkan masuk ke dashboard.
            </p>

            <form onSubmit={handleAddAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Google
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Role
                </label>
                <select
                  value={newRole}
                  onChange={(e: any) => setNewRole(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                >
                  <option value="admin">Admin (Kelola Karyawan, Kiosk & Export)</option>
                  <option value="super_admin">Super Admin (Akses Penuh)</option>
                  <option value="operator">Operator (Lihat & Export Presensi)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={submitting}
                  className="px-3.5 py-2 border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0051C3] hover:bg-[#0041A3] text-white rounded-md text-xs font-medium disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Tambahkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {editingAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 w-full max-w-md shadow-lg">
            <h3 className="text-sm font-semibold text-slate-900">Edit Admin</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Perbarui nama, email Google, role, atau status akun tanpa menghapus data.
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Nama tampilan di dashboard"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Google
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  disabled={editingIsPrimary}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
                {editingIsPrimary && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Email Super Admin utama tidak dapat diubah dari panel ini.
                  </p>
                )}
              </div>

              {!editingIsPrimary && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Role
                    </label>
                    <select
                      value={editRole}
                      onChange={(e: any) => setEditRole(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="operator">Operator</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e: any) => setEditStatus(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
                    >
                      <option value="ACTIVE">Aktif</option>
                      <option value="INACTIVE">Nonaktif</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAdmin(null)}
                  disabled={savingEdit}
                  className="px-3.5 py-2 border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-[#0051C3] hover:bg-[#0041A3] text-white rounded-md text-xs font-medium disabled:opacity-50"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
