import {
  Building2,
  CalendarCheck2,
  Compass,
  IndianRupee,
  LayoutDashboard,
  ReceiptText,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

export type PgNavView =
  | 'overview'
  | 'properties'
  | 'bookings'
  | 'residents'
  | 'rent'
  | 'staff'
  | 'guest-browse'
  | 'guest-account';

interface PgSidebarProps {
  activeView: PgNavView;
  onSelectView: (view: PgNavView) => void;
  isAdmin: boolean;
  pendingBookingsCount: number;
  unpaidRentCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function PgSidebar({
  activeView,
  onSelectView,
  isAdmin,
  pendingBookingsCount,
  unpaidRentCount,
  mobileOpen,
  onCloseMobile,
}: PgSidebarProps) {
  const adminLinks: Array<{
    id: PgNavView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'PGs & Rooms', icon: Building2 },
    { id: 'bookings', label: 'Guest Bookings', icon: CalendarCheck2, count: pendingBookingsCount },
    { id: 'residents', label: 'Residents Directory', icon: Users },
    { id: 'rent', label: 'Monthly Rent Ledger', icon: IndianRupee, count: unpaidRentCount },
    { id: 'staff', label: 'Staff Access', icon: ShieldCheck },
  ];

  const guestLinks: Array<{
    id: PgNavView;
    label: string;
    icon: typeof Compass;
  }> = [
    { id: 'guest-browse', label: 'Browse PGs & Book', icon: Compass },
    { id: 'guest-account', label: 'My Bookings & Rent', icon: ReceiptText },
  ];

  const renderNavButton = (item: {
    id: PgNavView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }) => {
    const Icon = item.icon;
    const active = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          onCloseMobile();
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          active
            ? 'bg-blue-50 text-blue-700'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
          <span className="truncate">{item.label}</span>
        </span>
        {item.count !== undefined && item.count > 0 && (
          <span
            className={`font-mono text-xs tabular-nums ${
              active ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          StayLedger PG
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        {isAdmin && (
          <div>
            <p className="mb-1.5 px-3 text-xs font-semibold text-slate-400">Manager Console</p>
            <nav className="space-y-1" aria-label="Manager navigation">
              {adminLinks.map(renderNavButton)}
            </nav>
          </div>
        )}

        <div>
          <p className="mb-1.5 px-3 text-xs font-semibold text-slate-400">Guest Portal</p>
          <nav className="space-y-1" aria-label="Guest navigation">
            {guestLinks.map(renderNavButton)}
          </nav>
        </div>
      </div>

      <div className="border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
        <span>{isAdmin ? 'Admin & Manager Access' : 'Guest Booking Access'}</span>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full shrink-0 lg:block">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
