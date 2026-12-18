import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { BedDouble, CheckCircle2, MapPin, Search, X } from 'lucide-react';
import { cancelGuestBooking, createGuestBooking } from '../lib/pgService';
import type {
  GenderPolicy,
  IdProofType,
  PgBooking,
  PgProperty,
  PgRoom,
  RentInvoice,
  SharingType,
} from '../types/pg';

interface GuestPortalProps {
  mode: 'browse' | 'account';
  user: User | null;
  onSignIn: () => Promise<void>;
  properties: PgProperty[];
  rooms: PgRoom[];
  myBookings: PgBooking[];
  myInvoices: RentInvoice[];
  onRefresh: () => Promise<void>;
  onSwitchToAccount: () => void;
}

export function GuestPortal({
  mode,
  user,
  onSignIn,
  properties,
  rooms,
  myBookings,
  myInvoices,
  onRefresh,
  onSwitchToAccount,
}: GuestPortalProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | GenderPolicy>('all');
  const [sharingFilter, setSharingFilter] = useState<'all' | SharingType>('all');
  const [onlyAvailable, setOnlyAvailable] = useState(true);

  // Booking Modal State
  const [bookingRoom, setBookingRoom] = useState<PgRoom | null>(null);
  const [guestName, setGuestName] = useState(user?.displayName ?? '');
  const [guestEmail, setGuestEmail] = useState(user?.email ?? '');
  const [guestPhone, setGuestPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [idProofType, setIdProofType] = useState<IdProofType>('Aadhaar');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [occupation, setOccupation] = useState('');
  const [moveInDate, setMoveInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const propertyMap = useMemo(() => {
    const map = new Map<string, PgProperty>();
    for (const p of properties) map.set(p.id, p);
    return map;
  }, [properties]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const pg = propertyMap.get(r.pgId);
      if (onlyAvailable && (r.occupiedBeds >= r.totalBeds || r.status !== 'available')) {
        return false;
      }
      if (genderFilter !== 'all' && pg?.genderPolicy !== genderFilter) return false;
      if (sharingFilter !== 'all' && r.sharingType !== sharingFilter) return false;
      if (q) {
        const hay = `${r.pgName} ${pg?.city ?? ''} ${pg?.address ?? ''} ${r.roomNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rooms, propertyMap, onlyAvailable, genderFilter, sharingFilter, search]);

  const openBookModal = (room: PgRoom) => {
    setBookingRoom(room);
    setGuestName(user?.displayName ?? '');
    setGuestEmail(user?.email ?? '');
    setError(null);
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingRoom) return;
    if (!user) {
      setError('Please sign in with Google first so we can link your booking safely.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await createGuestBooking({
        room: bookingRoom,
        guestName,
        guestEmail,
        guestPhone,
        emergencyContact,
        idProofType,
        idProofNumber,
        occupation,
        moveInDate,
        notes,
      });
      await onRefresh();
      setBookingRoom(null);
      setSuccessMsg(
        `Booking request submitted for ${bookingRoom.pgName} (Room ${bookingRoom.roomNumber}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    setError(null);
    try {
      await cancelGuestBooking(bookingId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel booking.');
    }
  };

  if (mode === 'account') {
    return (
      <div className="h-full overflow-y-auto bg-slate-50 p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              My Bookings & Monthly Rent Ledger
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Track your room reservation status and view your month-wise rent receipts.
            </p>
          </div>

          {!user ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-900">
                Sign in to view your bookings and rent ledger
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Your personal verification data and rent invoices are protected under your Google
                account.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Sign In with Google
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <section className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  My Room Bookings
                </h3>
                {myBookings.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                    You have not submitted any PG room bookings yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myBookings.map((b) => (
                      <article
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-xs"
                      >
                        <div>
                          <div className="font-display text-sm font-semibold text-slate-900">
                            {b.pgName} · Room {b.roomNumber}
                          </div>
                          <div className="mt-1 text-slate-500">
                            Move-in <span className="font-mono tabular-nums">{b.moveInDate}</span>{' '}
                            · Rent{' '}
                            <span className="font-mono tabular-nums">
                              ₹{b.monthlyRent.toLocaleString('en-IN')}/mo
                            </span>{' '}
                            · ID: {b.idProofType} ({b.idProofNumber})
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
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
                          {b.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleCancelBooking(b.id)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  My Month-wise Rent Invoices
                </h3>
                {myInvoices.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                    No monthly rent invoices have been generated for your account yet.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="px-5 py-2.5 font-medium">Month</th>
                          <th className="px-4 py-2.5 font-medium">PG / Room</th>
                          <th className="px-4 py-2.5 text-right font-medium">Total Due</th>
                          <th className="px-4 py-2.5 text-right font-medium">Paid</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                          <th className="px-5 py-2.5 font-medium">Paid Date / Ref</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {myInvoices
                          .slice()
                          .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth))
                          .map((inv) => (
                            <tr key={inv.id} className="h-11">
                              <td className="px-5 py-2 font-mono tabular-nums font-medium text-slate-900">
                                {inv.billingMonth}
                              </td>
                              <td className="px-4 py-2">
                                {inv.pgName} · Room {inv.roomNumber}
                              </td>
                              <td className="px-4 py-2 text-right font-mono tabular-nums">
                                ₹{inv.totalDue.toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-2 text-right font-mono tabular-nums text-emerald-700">
                                ₹{inv.amountPaid.toLocaleString('en-IN')}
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
                              <td className="px-5 py-2 font-mono text-slate-500">
                                {inv.paidAt
                                  ? `${inv.paidAt}${inv.transactionRef ? ` (${inv.transactionRef})` : ''}`
                                  : `Due ${inv.dueDate}`}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Browse Paying Guest Rooms & Book Bed
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Compare room sharing options, monthly rent, security deposit, and book with your
              personal verification details.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={onSwitchToAccount}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              View My Bookings ({myBookings.length})
            </button>
          )}
        </div>

        {successMsg && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>{successMsg}</span>
            </span>
            <button
              type="button"
              onClick={onSwitchToAccount}
              className="font-semibold underline"
            >
              Track Booking
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PG name, city, or area..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'all' | GenderPolicy)}
              aria-label="Filter by gender policy"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800"
            >
              <option value="all">All Policies</option>
              <option value="coed">Co-ed</option>
              <option value="boys">Boys Only</option>
              <option value="girls">Girls Only</option>
            </select>

            <select
              value={sharingFilter}
              onChange={(e) => setSharingFilter(e.target.value as 'all' | SharingType)}
              aria-label="Filter by sharing type"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800"
            >
              <option value="all">All Sharing Types</option>
              <option value="single">Single</option>
              <option value="double">Double</option>
              <option value="triple">Triple</option>
              <option value="quad">Quad</option>
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Available beds only</span>
            </label>
          </div>
        </div>

        {/* Rooms Catalog Grid */}
        {filteredRooms.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <BedDouble className="mx-auto h-6 w-6 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-800">
              No matching PG rooms available
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your filters or ask a PG Admin to publish properties and rooms.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => {
              const pg = propertyMap.get(room.pgId);
              const bedsFree = Math.max(0, room.totalBeds - room.occupiedBeds);
              const canBook = bedsFree > 0 && room.status === 'available';

              return (
                <article
                  key={room.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-semibold text-slate-900">
                          {room.pgName}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {pg?.city ?? 'City'} · {pg?.genderPolicy?.toUpperCase() ?? 'PG'}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium text-slate-700 shrink-0">
                        Room {room.roomNumber}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span className="capitalize">{room.sharingType} sharing</span>
                      <span aria-hidden="true">·</span>
                      <span>{room.floor}</span>
                      <span aria-hidden="true">·</span>
                      <span>{room.hasAc ? 'AC' : 'Non-AC'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{room.hasAttachedBath ? 'Attached Bath' : 'Shared Bath'}</span>
                    </div>

                    {pg?.amenities && pg.amenities.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        {pg.amenities.slice(0, 4).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
                          ₹{room.monthlyRent.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-slate-500"> / month</span>
                      </div>
                      <span
                        className={`font-mono text-xs tabular-nums font-medium ${
                          canBook ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {bedsFree} / {room.totalBeds} beds free
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-slate-500">
                        Deposit ₹{room.securityDeposit.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        disabled={!canBook}
                        onClick={() => openBookModal(room)}
                        className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                      >
                        {canBook ? 'Book Room' : 'Full'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Guest Booking Modal with Personal Data */}
      {bookingRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Book {bookingRoom.pgName} — Room {bookingRoom.roomNumber}
                </h3>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  ₹{bookingRoom.monthlyRent.toLocaleString('en-IN')}/month · Security Deposit ₹
                  {bookingRoom.securityDeposit.toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingRoom(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!user ? (
              <div className="p-6 text-center">
                <p className="text-sm font-medium text-slate-900">
                  Sign in with Google to submit your booking
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  We link your reservation and personal verification details securely to your
                  account.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Continue with Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookSubmit} className="space-y-4 p-6 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Full Name</label>
                    <input
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Email Address</label>
                    <input
                      required
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Phone Number</label>
                    <input
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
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
                      placeholder="Parent / Guardian Name & Phone"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">ID Proof Type</label>
                    <select
                      value={idProofType}
                      onChange={(e) => setIdProofType(e.target.value as IdProofType)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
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
                      value={idProofNumber}
                      onChange={(e) => setIdProofNumber(e.target.value)}
                      placeholder="XXXX-XXXX-1234"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Preferred Move-In
                    </label>
                    <input
                      required
                      type="date"
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Occupation / Company / College
                  </label>
                  <input
                    required
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="e.g. Software Engineer at Acme Tech"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Meal preference, parking need, expected arrival time..."
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-700">
                    {error}
                  </div>
                )}

                <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setBookingRoom(null)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting ? 'Submitting Booking...' : 'Submit Booking Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
