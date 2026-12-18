import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileSpreadsheet,
  IndianRupee,
  Search,
  X,
} from 'lucide-react';
import { generateMonthlyRentInvoices, updateRentInvoicePayment } from '../lib/pgService';
import type {
  PaymentMethod,
  PgProperty,
  PgResident,
  RentInvoice,
  RentStatus,
} from '../types/pg';

interface MonthlyRentLedgerProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  properties: PgProperty[];
  residents: PgResident[];
  invoices: RentInvoice[];
  onRefresh: () => Promise<void>;
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function MonthlyRentLedger({
  selectedMonth,
  onChangeMonth,
  properties,
  residents,
  invoices,
  onRefresh,
}: MonthlyRentLedgerProps) {
  const [pgFilter, setPgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RentStatus>('all');
  const [search, setSearch] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Payment Modal State
  const [activeInvoice, setActiveInvoice] = useState<RentInvoice | null>(null);
  const [extraCharges, setExtraCharges] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [transactionRef, setTransactionRef] = useState('');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const monthInvoices = useMemo(
    () => invoices.filter((inv) => inv.billingMonth === selectedMonth),
    [invoices, selectedMonth]
  );

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthInvoices.filter((inv) => {
      if (pgFilter && inv.pgId !== pgFilter) return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (
        q &&
        !inv.residentName.toLowerCase().includes(q) &&
        !inv.residentPhone.toLowerCase().includes(q) &&
        !inv.roomNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [monthInvoices, pgFilter, statusFilter, search]);

  const activeResidentsCount = useMemo(
    () => residents.filter((r) => r.status !== 'vacated').length,
    [residents]
  );

  const unbilledCount = useMemo(() => {
    const billedIds = new Set(monthInvoices.map((inv) => inv.residentId));
    return residents.filter((r) => r.status !== 'vacated' && !billedIds.has(r.id)).length;
  }, [residents, monthInvoices]);

  const totals = useMemo(() => {
    return filteredInvoices.reduce(
      (acc, inv) => {
        acc.due += inv.totalDue;
        acc.paid += inv.amountPaid;
        if (inv.status === 'paid') acc.paidCount += 1;
        else if (inv.status === 'partial') acc.partialCount += 1;
        else acc.unpaidCount += 1;
        return acc;
      },
      { due: 0, paid: 0, paidCount: 0, partialCount: 0, unpaidCount: 0 }
    );
  }, [filteredInvoices]);

  const handleGenerateBills = async () => {
    setError(null);
    setInfoMsg(null);
    setGenerating(true);
    try {
      const created = await generateMonthlyRentInvoices({
        billingMonth: selectedMonth,
        residents,
        existingInvoices: monthInvoices,
      });
      await onRefresh();
      setInfoMsg(
        created > 0
          ? `Generated ${created} rent invoice(s) for ${selectedMonth}.`
          : `All active residents already have rent invoices for ${selectedMonth}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate monthly bills.');
    } finally {
      setGenerating(false);
    }
  };

  const openPaymentModal = (inv: RentInvoice) => {
    setActiveInvoice(inv);
    setExtraCharges(inv.extraCharges);
    setAmountPaid(inv.amountPaid > 0 ? inv.amountPaid : inv.totalDue);
    setPaymentMethod(inv.paymentMethod === 'none' ? 'upi' : inv.paymentMethod);
    setTransactionRef(inv.transactionRef);
    setPaidAt(inv.paidAt || new Date().toISOString().slice(0, 10));
    setNotes(inv.notes);
    setError(null);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    setSavingPayment(true);
    setError(null);
    try {
      await updateRentInvoicePayment(activeInvoice, {
        extraCharges,
        amountPaid,
        paymentMethod,
        transactionRef,
        paidAt,
        notes,
      });
      await onRefresh();
      setActiveInvoice(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header & Month Selector */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Month-wise Rent Ledger
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Generate monthly rent invoices per resident, add utility extras, and record UPI, cash,
              or bank payments month by month.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
                aria-label="Previous month"
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) onChangeMonth(e.target.value);
                }}
                aria-label="Select billing month"
                className="bg-transparent px-2 py-1 font-mono text-xs font-medium text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
                aria-label="Next month"
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={generating || activeResidentsCount === 0}
              onClick={handleGenerateBills}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>
                {generating
                  ? 'Generating...'
                  : unbilledCount > 0
                    ? `Generate ${unbilledCount} Bill(s)`
                    : `Sync Bills (${selectedMonth})`}
              </span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Total Billed ({selectedMonth})</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
              ₹{totals.due.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Rent Collected</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
              ₹{totals.paid.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Balance Pending</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700">
              ₹{(totals.due - totals.paid).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Invoice Breakdown</div>
            <div className="mt-1 font-mono text-xs font-medium tabular-nums text-slate-800">
              {totals.paidCount} paid · {totals.partialCount} partial · {totals.unpaidCount} unpaid
            </div>
          </div>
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
                placeholder="Search resident, phone, room..."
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
            {(['all', 'unpaid', 'partial', 'paid'] as const).map((s) => (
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

        {infoMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            {infoMsg}
          </div>
        )}

        {/* Month-wise Ledger Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredInvoices.length === 0 ? (
            <div className="p-10 text-center">
              <IndianRupee className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-800">
                No rent invoices for {selectedMonth}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {activeResidentsCount > 0
                  ? `Click "Generate ${unbilledCount} Bill(s)" to create monthly rent entries for all active residents.`
                  : 'Check in or add active residents first before generating monthly rent bills.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Resident</th>
                    <th className="px-4 py-2.5 font-medium">PG / Room</th>
                    <th className="px-4 py-2.5 text-right font-medium">Base Rent</th>
                    <th className="px-4 py-2.5 text-right font-medium">Extras</th>
                    <th className="px-4 py-2.5 text-right font-medium">Total Due</th>
                    <th className="px-4 py-2.5 text-right font-medium">Paid</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Method / Date</th>
                    <th className="px-5 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="h-11 hover:bg-slate-50/80">
                      <td className="px-5 py-2">
                        <div className="font-medium text-slate-900">{inv.residentName}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {inv.residentPhone}
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="text-slate-900">{inv.pgName}</div>
                        <div className="text-[11px] text-slate-500">Room {inv.roomNumber}</div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        ₹{inv.baseRent.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-500">
                        ₹{inv.extraCharges.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                        ₹{inv.totalDue.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-emerald-700">
                        ₹{inv.amountPaid.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2">
                        {inv.status === 'paid' && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Paid</span>
                          </span>
                        )}
                        {inv.status === 'partial' && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                            <Clock3 className="h-3.5 w-3.5" />
                            <span>Partial</span>
                          </span>
                        )}
                        {inv.status === 'unpaid' && (
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <Clock3 className="h-3.5 w-3.5" />
                            <span>Unpaid</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-slate-500">
                        {inv.amountPaid > 0 ? (
                          <span>
                            <span className="uppercase">{inv.paymentMethod}</span> ·{' '}
                            <span className="font-mono tabular-nums">{inv.paidAt}</span>
                          </span>
                        ) : (
                          <span>Due {inv.dueDate}</span>
                        )}
                      </td>
                      <td className="px-5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => openPaymentModal(inv)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                        >
                          {inv.status === 'paid' ? 'Edit Receipt' : 'Record Payment'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Record / Edit Monthly Rent Payment Modal */}
      {activeInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Rent Receipt — {activeInvoice.billingMonth}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeInvoice.residentName} · {activeInvoice.pgName} (Room{' '}
                  {activeInvoice.roomNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInvoice(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-500">Base Rent</div>
                  <div className="text-sm font-semibold text-slate-900">
                    ₹{activeInvoice.baseRent.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Payable</div>
                  <div className="text-sm font-semibold text-blue-700">
                    ₹{(activeInvoice.baseRent + extraCharges).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Extra Charges (Electricity/Food)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={extraCharges}
                    onChange={(e) => setExtraCharges(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-medium text-slate-700">Amount Paid (₹)</label>
                    <button
                      type="button"
                      onClick={() => setAmountPaid(activeInvoice.baseRent + extraCharges)}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      Pay Full
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={activeInvoice.baseRent + extraCharges}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card</option>
                    <option value="none">None</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Payment Date</label>
                  <input
                    type="date"
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Transaction Reference / Receipt No.
                </label>
                <input
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="UTR / UPI Ref / Receipt #"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">Notes</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remark (e.g. includes EB meter reading)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveInvoice(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingPayment ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
