import React, { useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../lib/firebase';
import { addAdminManager, removeAdminManager } from '../lib/pgService';
import type { AdminUser } from '../types/pg';

interface StaffAccessViewProps {
  admins: AdminUser[];
  currentUid: string;
  onRefresh: () => Promise<void>;
}

export function StaffAccessView({ admins, currentUid, onRefresh }: StaffAccessViewProps) {
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'manager'>('manager');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await addAdminManager({ uid, email, name, role });
      setUid('');
      setEmail('');
      setName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grant manager access.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (targetUid: string) => {
    setError(null);
    try {
      await removeAdminManager(targetUid);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove manager access.');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            PG Admin & Manager Access Control
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Manage authorized PG managers who can inspect resident records, verify bookings, and
            manage month-wise rent ledgers.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-900">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            <span>Primary Owner Account: {BOOTSTRAP_ADMIN_EMAIL}</span>
          </div>
          <p className="mt-1 text-slate-500">
            Your signed-in Firebase UID is <span className="font-mono text-slate-800">{currentUid}</span>.
          </p>
        </div>

        <form
          onSubmit={handleAdd}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Grant PG Manager Role
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="Firebase User UID"
              className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-slate-900"
            />
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Manager Full Name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="manager@example.com"
              className="rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
            />
            <div className="flex gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'admin' | 'manager')}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900"
              >
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              {error}
            </div>
          )}
        </form>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {admins.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No additional managers added yet.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-5 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Email</th>
                  <th className="px-4 py-2.5 font-medium">UID</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-5 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id} className="h-11">
                    <td className="px-5 py-2 font-medium text-slate-900">{a.name}</td>
                    <td className="px-4 py-2 text-slate-600">{a.email}</td>
                    <td className="px-4 py-2 font-mono text-slate-500">{a.uid}</td>
                    <td className="px-4 py-2 capitalize">{a.role}</td>
                    <td className="px-5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemove(a.uid)}
                        aria-label={`Remove ${a.name}`}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
