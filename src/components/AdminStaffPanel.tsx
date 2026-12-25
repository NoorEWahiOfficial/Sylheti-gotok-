import React, { useState } from 'react';
import { UserPlus, Trash2, ShieldCheck, Pause, Play } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { roleLabel } from '../lib/i18n';
import {
  ALL_PERMISSIONS,
  PERMISSION_LABELS,
  type AuthUser,
  type Language,
  type Permission,
} from '../lib/types';

interface AdminStaffPanelProps {
  staff: AuthUser[];
  language: Language;
  onRefresh: () => void;
}

export function AdminStaffPanel({ staff, language, onRefresh }: AdminStaffPanelProps) {
  const bn = language === 'bn';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'manager' | 'employee' | 'support'>('employee');
  const [permissions, setPermissions] = useState<Permission[]>(['customer_service', 'biodata_entry']);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const togglePerm = (p: Permission) => {
    setPermissions((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSaving(true);
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password, role, permissions }),
      });
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setMsg(bn ? 'নতুন ম্যানেজার/কর্মী অ্যাকাউন্ট তৈরি হয়েছে।' : 'Staff account created successfully.');
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create staff');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (member: AuthUser, patch: Partial<{ role: string; status: string; permissions: Permission[] }>) => {
    setErr('');
    try {
      await apiRequest(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Update failed');
    }
  };

  const handleDelete = async (member: AuthUser) => {
    if (!window.confirm(bn ? `${member.fullName}-এর অ্যাকাউন্ট স্থায়ীভাবে মুছবেন?` : `Remove ${member.fullName}?`)) return;
    await apiRequest(`/api/admin/staff/${member.id}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-8">
      <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/40 p-5">
        <h3 className="text-lg font-bold text-[#9E1B32] flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-[#C4932E]" />
          {bn ? 'নতুন ম্যানেজার / কর্মী / সাপোর্ট প্রতিনিধি যুক্ত করুন' : 'Create Manager, Employee, or Support Account'}
        </h3>
        {err && <div className="mb-3 rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-3 py-2 text-sm text-[#7C1427]">{err}</div>}
        {msg && <div className="mb-3 rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-3 py-2 text-sm text-[#1F1517]">{msg}</div>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required placeholder={bn ? 'পূর্ণ নাম' : 'Full Name'} value={fullName} onChange={(e) => setFullName(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-sm" />
            <input required type="email" placeholder={bn ? 'ইমেইল' : 'Email'} value={email} onChange={(e) => setEmail(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-sm" />
            <input required placeholder={bn ? 'ফোন নম্বর' : 'Phone'} value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-sm" />
            <input required type="password" minLength={8} placeholder={bn ? 'পাসওয়ার্ড (৮+ অক্ষর)' : 'Password (8+ chars)'} value={password} onChange={(e) => setPassword(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-sm" />
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm font-semibold text-[#9E1B32] mr-2">{bn ? 'পদবি:' : 'Role:'}</span>
            {(['manager', 'employee', 'support'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  if (r === 'support') setPermissions(['customer_service', 'user_assistance']);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  role === r ? 'bg-[#9E1B32] text-white border-[#9E1B32]' : 'bg-white border-[#C4932E]/40 text-[#1F1517]'
                }`}
              >
                {roleLabel(r, language)}
              </button>
            ))}
          </div>

          <div>
            <p className="text-sm font-semibold text-[#9E1B32] mb-2">
              {bn ? 'অনুমতি নির্বাচন করুন (শুধুমাত্র নির্ধারিত বিভাগে প্রবেশাধিকার পাবেন):' : 'Assign Granular Permissions:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {ALL_PERMISSIONS.map((p) => {
                const lockedOut = role === 'support' && p !== 'customer_service' && p !== 'user_assistance';
                return (
                  <label
                    key={p}
                    className={`flex items-center gap-2 text-xs p-2.5 rounded-lg border bg-white ${
                      lockedOut ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer border-[#C4932E]/30'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={lockedOut}
                      checked={permissions.includes(p)}
                      onChange={() => togglePerm(p)}
                      className="accent-[#9E1B32]"
                    />
                    <span>{bn ? PERMISSION_LABELS[p].bn : PERMISSION_LABELS[p].en}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer">
            {saving ? '...' : (bn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Staff Account')}
          </button>
        </form>
      </div>

      {/* Existing Staff List */}
      <div className="space-y-4">
        <h4 className="text-base font-bold text-[#9E1B32] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C4932E]" />
          {bn ? `নিয়োগকৃত ম্যানেজার ও কর্মী (${staff.length})` : `Appointed Staff (${staff.length})`}
        </h4>
        {staff.length === 0 ? (
          <p className="text-sm text-[#5C4B4F]">{bn ? 'এখনো কোনো ম্যানেজার বা কর্মী যুক্ত করা হয়নি।' : 'No staff accounts created yet.'}</p>
        ) : (
          <div className="space-y-4">
            {staff.map((m) => (
              <div key={m.id} className="rounded-xl border border-[#C4932E]/35 bg-[#FDFBF8] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#9E1B32]">
                      {m.fullName} · <span className="font-medium text-[#7C1427]">{roleLabel(m.role, language)}</span>
                    </p>
                    <p className="text-xs text-[#5C4B4F] tabular-nums">
                      {m.email} · {m.phone} · {m.status === 'active' ? (bn ? 'সক্রিয়' : 'Active') : (bn ? 'স্থগিত' : 'Suspended')} · {bn ? `কার্যক্রম: ${m.actionsCount || 0}` : `Actions: ${m.actionsCount || 0}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => handleUpdate(m, { role: e.target.value })}
                      className="px-2.5 py-1.5 rounded-md border border-[#C4932E]/40 bg-white text-xs"
                    >
                      <option value="manager">{roleLabel('manager', language)}</option>
                      <option value="employee">{roleLabel('employee', language)}</option>
                      <option value="support">{roleLabel('support', language)}</option>
                    </select>
                    <button
                      onClick={() => handleUpdate(m, { status: m.status === 'active' ? 'suspended' : 'active' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#C4932E]/50 bg-white text-xs font-semibold cursor-pointer"
                    >
                      {m.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {m.status === 'active' ? (bn ? 'স্থগিত' : 'Suspend') : (bn ? 'সক্রিয়' : 'Activate')}
                    </button>
                    <button
                      onClick={() => handleDelete(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#9E1B32]/40 text-[#9E1B32] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {bn ? 'অপসারণ' : 'Remove'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_PERMISSIONS.map((p) => {
                    const active = m.permissions.includes(p);
                    const disabled = m.role === 'support' && p !== 'customer_service' && p !== 'user_assistance';
                    return (
                      <button
                        key={p}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          const next = active ? m.permissions.filter((x) => x !== p) : [...m.permissions, p];
                          handleUpdate(m, { permissions: next });
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] border transition-colors cursor-pointer disabled:opacity-35 ${
                          active ? 'bg-[#9E1B32] text-white border-[#9E1B32]' : 'bg-white text-[#5C4B4F] border-[#C4932E]/30'
                        }`}
                      >
                        {bn ? PERMISSION_LABELS[p].bn : PERMISSION_LABELS[p].en}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
