import React, { useMemo, useState } from 'react';
import { Check, Search, UserCheck, X } from 'lucide-react';
import { checkInBookingToResident, updateBookingStatus } from '../lib/pgService';
import type { BookingStatus, PgBooking, PgRoom } from '../types/pg';

interface BookingsManagerProps {
  bookings: PgBooking[];
  rooms: PgRoom[];
  onRefresh: () => Promise<void>;
}

export function BookingsManager({ bookings, rooms, onRefresh }: BookingsManagerProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check-In Modal State
  const [checkInTarget, setCheckInTarget] = useState<PgBooking | null>(null);
  const [bedLabel, setBedLabel] = useState('Bed 1');
  const [depositPaid, setDepositPaid] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (
        q &&
        !b.guestName.toLowerCase().includes(q) &&
        !b.guestPhone.toLowerCase().includes(q) &&
        !b.pgName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, statusFilter, search]);

  const handleStatusChange = async (id: string, status: BookingStatus) => {
    setError(null);
    setBusyId(id);
    try {
      await updateBookingStatus(id, status);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update booking.');
    } finally {
      setBusyId(null);
    }
  };

  const openCheckInModal = (booking: PgBooking) => {
    const room = rooms.find((r) => r.id === booking.roomId);
    const nextBedNum = room ? Math.min(room.totalBeds, room.occupiedBeds + 1) : 1;
    setBedLabel(`Bed ${nextBedNum}`);
    setDepositPaid(true);
    setCheckInTarget(booking);
  };

  const handleConfirmCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    const room = rooms.find((r) => r.id === checkInTarget.roomId);
    if (!room) {
      setError('Assigned room no longer exists.');
      return;
    }
    if (room.occupiedBeds >= room.totalBeds) {
      setError(`Room ${room.roomNumber} has no vacant beds left.`);
      return;
    }

    setError(null);
    setBusyId(checkInTarget.id);
    try {
      await checkInBookingToResident({
        booking: checkInTarget,
        room,
        bedLabel,
        depositPaid,
      });
      await onRefresh();
      setCheckInTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Guest Bookings & Verification Queue
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Review personal verification data submitted by guests, approve requests, and check
            guests into active PG beds.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guest name, phone, or PG..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'pending', 'approved', 'checked_in', 'rejected'] as const).map((s) => (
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
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            No bookings match the selected filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((b) => {
              const isBusy = busyId === b.id;
              return (
                <article
                  key={b.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-semibold text-slate-900">
                          {b.guestName}
                        </h3>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-slate-600">{b.guestPhone}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">{b.guestEmail}</span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        <span className="font-medium text-slate-800">{b.pgName}</span> · Room{' '}
                        {b.roomNumber} ·{' '}
                        <span className="font-mono tabular-nums">
                          ₹{b.monthlyRent.toLocaleString('en-IN')}/mo
                        </span>{' '}
                        · Move-in <span className="font-mono tabular-nums">{b.moveInDate}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-medium capitalize ${
                          b.status === 'checked_in' || b.status === 'approved'
                            ? 'text-emerald-700'
                            : b.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-slate-600 sm:grid-cols-3">
                    <div>
                      <span className="text-slate-400">ID Proof:</span> {b.idProofType} (
                      <span className="font-mono">{b.idProofNumber}</span>)
                    </div>
                    <div>
                      <span className="text-slate-400">Occupation:</span> {b.occupation}
                    </div>
                    <div>
                      <span className="text-slate-400">Emergency:</span> {b.emergencyContact}
                    </div>
                  </div>

                  {b.notes && (
                    <p className="mt-2 text-slate-500">
                      <span className="text-slate-400">Notes:</span> {b.notes}
                    </p>
                  )}

                  {(b.status === 'pending' || b.status === 'approved') && (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                      {b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(b.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(b.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openCheckInModal(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Check In & Assign Bed</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Check-In Modal */}
      {checkInTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Check In Resident
              </h3>
              <button
                type="button"
                onClick={() => setCheckInTarget(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckIn} className="space-y-4 p-6 text-xs">
              <p className="text-slate-600">
                Assign <span className="font-semibold text-slate-900">{checkInTarget.guestName}</span>{' '}
                to <span className="font-semibold text-slate-900">{checkInTarget.pgName}</span>, Room{' '}
                {checkInTarget.roomNumber}.
              </p>

              <div>
                <label className="mb-1 block font-medium text-slate-700">Bed Label / Number</label>
                <input
                  required
                  value={bedLabel}
                  onChange={(e) => setBedLabel(e.target.value)}
                  placeholder="Bed 1 / Window Bed"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={depositPaid}
                  onChange={(e) => setDepositPaid(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>
                  Security deposit collected (₹
                  {checkInTarget.securityDeposit.toLocaleString('en-IN')})
                </span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setCheckInTarget(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === checkInTarget.id}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busyId === checkInTarget.id ? 'Checking In...' : 'Confirm Check-In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
