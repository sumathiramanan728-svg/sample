import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import {
  createDirectResident,
  deleteResidentRecord,
  updateResidentRecord,
} from '../lib/pgService';
import type {
  IdProofType,
  PgProperty,
  PgResident,
  PgRoom,
  RentInvoice,
  ResidentStatus,
} from '../types/pg';

interface ResidentsManagerProps {
  properties: PgProperty[];
  rooms: PgRoom[];
  residents: PgResident[];
  invoices: RentInvoice[];
  onRefresh: () => Promise<void>;
}

export function ResidentsManager({
  properties,
  rooms,
  residents,
  invoices,
  onRefresh,
}: ResidentsManagerProps) {
  const [search, setSearch] = useState('');
  const [pgFilter, setPgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ResidentStatus>('all');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Add / Edit Resident Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResident, setEditingResident] = useState<PgResident | null>(null);
  const [inspectResident, setInspectResident] = useState<PgResident | null>(null);

  // Form fields
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [bedLabel, setBedLabel] = useState('Bed 1');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [idProofType, setIdProofType] = useState<IdProofType>('Aadhaar');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [occupation, setOccupation] = useState('');
  const [moveInDate, setMoveInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [moveOutDate, setMoveOutDate] = useState('');
  const [monthlyRent, setMonthlyRent] = useState(9500);
  const [securityDeposit, setSecurityDeposit] = useState(15000);
  const [depositPaid, setDepositPaid] = useState(true);
  const [status, setStatus] = useState<ResidentStatus>('active');

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.occupiedBeds < r.totalBeds && r.status !== 'maintenance'),
    [rooms]
  );

  const filteredResidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return residents.filter((r) => {
      if (pgFilter && r.pgId !== pgFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (
        q &&
        !r.fullName.toLowerCase().includes(q) &&
        !r.phone.toLowerCase().includes(q) &&
        !r.roomNumber.toLowerCase().includes(q) &&
        !r.pgName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [residents, pgFilter, statusFilter, search]);

  const residentInvoices = useMemo(() => {
    if (!inspectResident) return [];
    return invoices
      .filter((inv) => inv.residentId === inspectResident.id)
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth));
  }, [invoices, inspectResident]);

  const openAddModal = () => {
    const firstRoom = availableRooms[0] ?? null;
    setEditingResident(null);
    setSelectedRoomId(firstRoom?.id ?? '');
    setBedLabel(firstRoom ? `Bed ${firstRoom.occupiedBeds + 1}` : 'Bed 1');
    setFullName('');
    setEmail('');
    setPhone('');
    setEmergencyContact('');
    setIdProofType('Aadhaar');
    setIdProofNumber('');
    setOccupation('');
    setMoveInDate(new Date().toISOString().slice(0, 10));
    setMoveOutDate('');
    setMonthlyRent(firstRoom?.monthlyRent ?? 9500);
    setSecurityDeposit(firstRoom?.securityDeposit ?? 15000);
    setDepositPaid(true);
    setStatus('active');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (res: PgResident) => {
    setEditingResident(res);
    setSelectedRoomId(res.roomId);
    setBedLabel(res.bedLabel);
    setFullName(res.fullName);
    setEmail(res.email);
    setPhone(res.phone);
    setEmergencyContact(res.emergencyContact);
    setIdProofType(res.idProofType);
    setIdProofNumber(res.idProofNumber);
    setOccupation(res.occupation);
    setMoveInDate(res.moveInDate);
    setMoveOutDate(res.moveOutDate);
    setMonthlyRent(res.monthlyRent);
    setSecurityDeposit(res.securityDeposit);
    setDepositPaid(res.depositPaid);
    setStatus(res.status);
    setError(null);
    setModalOpen(true);
  };

  const handleSaveResident = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingResident) {
        const room = rooms.find((r) => r.id === editingResident.roomId);
        await updateResidentRecord(
          editingResident,
          {
            fullName,
            email,
            phone,
            emergencyContact,
            occupation,
            bedLabel,
            monthlyRent,
            depositPaid,
            status,
            moveOutDate:
              status === 'vacated' && !moveOutDate
                ? new Date().toISOString().slice(0, 10)
                : moveOutDate,
          },
          room
        );
      } else {
        const room = rooms.find((r) => r.id === selectedRoomId);
        if (!room) throw new Error('Please select an available room.');
        await createDirectResident({
          room,
          bedLabel,
          fullName,
          email,
          phone,
          emergencyContact,
          idProofType,
          idProofNumber,
          occupation,
          moveInDate,
          monthlyRent,
          securityDeposit,
          depositPaid,
        });
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save resident record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (res: PgResident) => {
    setError(null);
    try {
      await deleteResidentRecord(res.id);
      if (inspectResident?.id === res.id) setInspectResident(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete resident.');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Residents Directory & Person Profiles
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage respective resident personal records, room/bed assignments, and inspect
              month-by-month rent history per person.
            </p>
          </div>

          <button
            type="button"
            disabled={availableRooms.length === 0}
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Walk-In Resident</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, room..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={pgFilter}
              onChange={(e) => setPgFilter(e.target.value)}
              aria-label="Filter by PG"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="">All PG Properties</option>
              {properties.map((pg) => (
                <option key={pg.id} value={pg.id}>
                  {pg.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'active', 'notice', 'vacated'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === s
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredResidents.length === 0 ? (
            <div className="p-10 text-center">
              <UserPlus className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-800">No residents found</p>
              <p className="mt-1 text-xs text-slate-500">
                Check in an approved guest booking or add a walk-in resident to an available bed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Resident</th>
                    <th className="px-4 py-2.5 font-medium">PG & Room</th>
                    <th className="px-4 py-2.5 font-medium">Phone & ID</th>
                    <th className="px-4 py-2.5 font-medium">Move-In</th>
                    <th className="px-4 py-2.5 text-right font-medium">Monthly Rent</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredResidents.map((res) => (
                    <tr
                      key={res.id}
                      onClick={() => setInspectResident(res)}
                      className="h-11 cursor-pointer hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-2">
                        <div className="font-medium text-slate-900">{res.fullName}</div>
                        <div className="text-[11px] text-slate-500">{res.occupation}</div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="text-slate-900">{res.pgName}</div>
                        <div className="text-[11px] text-slate-500">
                          Room {res.roomNumber} · {res.bedLabel}
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-mono">{res.phone}</div>
                        <div className="text-[11px] text-slate-500">
                          {res.idProofType}: {res.idProofNumber}
                        </div>
                      </td>
                      <td className="px-4 py-2 font-mono tabular-nums text-slate-600">
                        {res.moveInDate}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                        ₹{res.monthlyRent.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`capitalize font-medium ${
                            res.status === 'active'
                              ? 'text-emerald-700'
                              : res.status === 'notice'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {res.status}
                        </span>
                      </td>
                      <td
                        className="px-5 py-2 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(res)}
                            aria-label={`Edit ${res.fullName}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(res)}
                            aria-label={`Delete ${res.fullName}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </div>

      {/* Person Profile & Month-wise Rent History Modal */}
      {inspectResident && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {inspectResident.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectResident.pgName} · Room {inspectResident.roomNumber} (
                  {inspectResident.bedLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectResident(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <span className="text-slate-400">Email:</span>{' '}
                  <span className="text-slate-800">{inspectResident.email}</span>
                </div>
                <div>
                  <span className="text-slate-400">Phone:</span>{' '}
                  <span className="font-mono text-slate-800">{inspectResident.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400">Emergency Contact:</span>{' '}
                  <span className="text-slate-800">{inspectResident.emergencyContact}</span>
                </div>
                <div>
                  <span className="text-slate-400">ID Verification:</span>{' '}
                  <span className="text-slate-800">
                    {inspectResident.idProofType} ({inspectResident.idProofNumber})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Occupation:</span>{' '}
                  <span className="text-slate-800">{inspectResident.occupation}</span>
                </div>
                <div>
                  <span className="text-slate-400">Security Deposit:</span>{' '}
                  <span className="font-mono tabular-nums text-slate-800">
                    ₹{inspectResident.securityDeposit.toLocaleString('en-IN')} (
                    {inspectResident.depositPaid ? 'Paid' : 'Pending'})
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2.5 font-display text-sm font-semibold text-slate-900">
                  Month-wise Rent History
                </h4>
                {residentInvoices.length === 0 ? (
                  <p className="rounded-lg border border-slate-200 p-4 text-center text-slate-500">
                    No monthly rent invoices recorded for this resident yet.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="px-4 py-2 font-medium">Month</th>
                          <th className="px-4 py-2 text-right font-medium">Total Due</th>
                          <th className="px-4 py-2 text-right font-medium">Paid</th>
                          <th className="px-4 py-2 font-medium">Method</th>
                          <th className="px-4 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {residentInvoices.map((inv) => (
                          <tr key={inv.id} className="h-10">
                            <td className="px-4 py-2 font-mono tabular-nums font-medium text-slate-900">
                              {inv.billingMonth}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              ₹{inv.totalDue.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              ₹{inv.amountPaid.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2 uppercase text-slate-500">
                              {inv.paymentMethod === 'none' ? '—' : inv.paymentMethod}
                            </td>
                            <td className="px-4 py-2 capitalize font-medium">
                              <span
                                className={
                                  inv.status === 'paid'
                                    ? 'text-emerald-700'
                                    : inv.status === 'partial'
                                      ? 'text-amber-700'
                                      : 'text-red-700'
                                }
                              >
                                {inv.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Resident Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingResident ? `Edit ${editingResident.fullName}` : 'Add Walk-In Resident'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveResident} className="space-y-4 p-6 text-xs">
              {!editingResident && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-slate-700">Assign Room</label>
                    <select
                      required
                      value={selectedRoomId}
                      onChange={(e) => {
                        const r = rooms.find((item) => item.id === e.target.value);
                        setSelectedRoomId(e.target.value);
                        if (r) {
                          setMonthlyRent(r.monthlyRent);
                          setSecurityDeposit(r.securityDeposit);
                          setBedLabel(`Bed ${r.occupiedBeds + 1}`);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      {availableRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.pgName} — Room {r.roomNumber} ({r.totalBeds - r.occupiedBeds} beds
                          free)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Bed Label</label>
                    <input
                      required
                      value={bedLabel}
                      onChange={(e) => setBedLabel(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Phone Number</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Emergency Contact
                  </label>
                  <input
                    required
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Parent / Guardian + Phone"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">ID Proof Type</label>
                  <select
                    disabled={Boolean(editingResident)}
                    value={idProofType}
                    onChange={(e) => setIdProofType(e.target.value as IdProofType)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                  >
                    <option value="Aadhaar">Aadhaar</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="PAN">PAN</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">ID Number</label>
                  <input
                    required
                    disabled={Boolean(editingResident)}
                    value={idProofNumber}
                    onChange={(e) => setIdProofNumber(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Occupation</label>
                  <input
                    required
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Software Engineer / Student"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Monthly Rent (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Move-In Date</label>
                  <input
                    type="date"
                    disabled={Boolean(editingResident)}
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                {editingResident && (
                  <>
                    <div>
                      <label className="mb-1 block font-medium text-slate-700">Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as ResidentStatus)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      >
                        <option value="active">Active</option>
                        <option value="notice">Notice</option>
                        <option value="vacated">Vacated</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-slate-700">Bed Label</label>
                      <input
                        value={bedLabel}
                        onChange={(e) => setBedLabel(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>
                  </>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={depositPaid}
                  onChange={(e) => setDepositPaid(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>
                  Security deposit received (₹{securityDeposit.toLocaleString('en-IN')})
                </span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingResident ? 'Save Resident' : 'Add Resident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
