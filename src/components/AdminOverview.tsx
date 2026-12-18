import { ArrowRight, Building2, CalendarCheck2, IndianRupee, Users } from 'lucide-react';
import type { PgBooking, PgProperty, PgResident, PgRoom, RentInvoice } from '../types/pg';
import type { PgNavView } from './PgSidebar';

interface AdminOverviewProps {
  properties: PgProperty[];
  rooms: PgRoom[];
  bookings: PgBooking[];
  residents: PgResident[];
  invoices: RentInvoice[];
  selectedMonth: string;
  onNavigate: (view: PgNavView) => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function AdminOverview({
  properties,
  rooms,
  bookings,
  residents,
  invoices,
  selectedMonth,
  onNavigate,
  onSeedSampleData,
  seeding,
}: AdminOverviewProps) {
  const totalBeds = rooms.reduce((sum, r) => sum + r.totalBeds, 0);
  const occupiedBeds = rooms.reduce((sum, r) => sum + r.occupiedBeds, 0);
  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const activeResidents = residents.filter((r) => r.status !== 'vacated');
  const pendingBookings = bookings.filter((b) => b.status === 'pending');

  const monthInvoices = invoices.filter((inv) => inv.billingMonth === selectedMonth);
  const totalBilled = monthInvoices.reduce((sum, inv) => sum + inv.totalDue, 0);
  const totalCollected = monthInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const unpaidCount = monthInvoices.filter((inv) => inv.status !== 'paid').length;

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              PG Operations Overview
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Real-time occupancy, guest booking queue, resident directory, and{' '}
              <span className="font-mono tabular-nums">{selectedMonth}</span> rent collection.
            </p>
          </div>

          {properties.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedSampleData}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              {seeding ? 'Seeding PGs & Rooms...' : 'Seed Sample PGs & Rooms'}
            </button>
          )}
        </div>

        {/* 4-column KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>PG Properties & Rooms</span>
              <Building2 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {properties.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {rooms.length} rooms · {occupiedBeds}/{totalBeds} beds ({occupancyPct}%)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Residents</span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {activeResidents.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {residents.filter((r) => r.status === 'notice').length} on notice ·{' '}
              {residents.filter((r) => r.status === 'vacated').length} vacated
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending Bookings</span>
              <CalendarCheck2 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {pendingBookings.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {bookings.length} total guest requests
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Rent Collected ({selectedMonth})</span>
              <IndianRupee className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              ₹{totalCollected.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              of ₹{totalBilled.toLocaleString('en-IN')} billed · {unpaidCount} pending
            </div>
          </div>
        </div>

        {/* Two-column Operational Panels */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Pending Guest Bookings */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Recent Guest Booking Requests
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                <span>Manage All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No guest bookings submitted yet. Guests can book available beds from the Guest
                Portal.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {bookings.slice(0, 5).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-4 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{b.guestName}</div>
                      <div className="mt-0.5 truncate text-slate-500">
                        {b.pgName} · Room {b.roomNumber} · Move-in{' '}
                        <span className="font-mono tabular-nums">{b.moveInDate}</span>
                      </div>
                    </div>
                    <span className="font-mono capitalize text-slate-700 shrink-0">
                      {b.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Month-wise Rent Ledger Snapshot */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Monthly Rent Snapshot ({selectedMonth})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('rent')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                <span>Open Rent Ledger</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {monthInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No rent invoices generated for {selectedMonth} yet. Open Monthly Rent Ledger to
                generate bills for active residents.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {monthInvoices.slice(0, 5).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-4 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">
                        {inv.residentName}
                      </div>
                      <div className="mt-0.5 truncate text-slate-500">
                        {inv.pgName} · Room {inv.roomNumber}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-medium tabular-nums text-slate-900">
                        ₹{inv.amountPaid.toLocaleString('en-IN')} / ₹
                        {inv.totalDue.toLocaleString('en-IN')}
                      </div>
                      <div
                        className={`text-[11px] capitalize ${
                          inv.status === 'paid'
                            ? 'text-emerald-700'
                            : inv.status === 'partial'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {inv.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
