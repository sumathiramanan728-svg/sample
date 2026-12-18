import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogIn, LogOut, Menu } from 'lucide-react';
import { AdminOverview } from './components/AdminOverview';
import { BookingsManager } from './components/BookingsManager';
import { GuestPortal } from './components/GuestPortal';
import { MonthlyRentLedger } from './components/MonthlyRentLedger';
import { PgPropertiesManager } from './components/PgPropertiesManager';
import { PgSidebar, type PgNavView } from './components/PgSidebar';
import { ResidentsManager } from './components/ResidentsManager';
import { StaffAccessView } from './components/StaffAccessView';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  googleProvider,
  testFirestoreConnection,
} from './lib/firebase';
import {
  checkIsAdminRecord,
  listAdmins,
  listBookings,
  listPgProperties,
  listRentInvoices,
  listResidents,
  listRooms,
  seedSamplePgPropertiesAndRooms,
} from './lib/pgService';
import type {
  AdminUser,
  PgBooking,
  PgProperty,
  PgResident,
  PgRoom,
  RentInvoice,
} from './types/pg';

const VIEW_TITLES: Record<PgNavView, string> = {
  overview: 'Operations Overview',
  properties: 'PGs & Rooms',
  bookings: 'Guest Bookings',
  residents: 'Residents Directory',
  rent: 'Monthly Rent Ledger',
  staff: 'Staff Access',
  'guest-browse': 'Browse PGs & Book',
  'guest-account': 'My Bookings & Rent',
};

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [activeView, setActiveView] = useState<PgNavView>('guest-browse');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth);

  const [properties, setProperties] = useState<PgProperty[]>([]);
  const [rooms, setRooms] = useState<PgRoom[]>([]);
  const [bookings, setBookings] = useState<PgBooking[]>([]);
  const [residents, setResidents] = useState<PgResident[]>([]);
  const [invoices, setInvoices] = useState<RentInvoice[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    testFirestoreConnection();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        const isBootstrap = nextUser.email === BOOTSTRAP_ADMIN_EMAIL;
        const hasAdminDoc = isBootstrap ? true : await checkIsAdminRecord(nextUser.uid);
        const adminStatus = isBootstrap || hasAdminDoc;
        setIsAdmin(adminStatus);
        setActiveView((prev) =>
          prev === 'guest-browse' && adminStatus ? 'overview' : prev
        );
      } else {
        setIsAdmin(false);
        setActiveView((prev) =>
          prev === 'guest-browse' || prev === 'guest-account' ? prev : 'guest-browse'
        );
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [pgList, roomList] = await Promise.all([listPgProperties(), listRooms()]);
      setProperties(pgList);
      setRooms(roomList);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load PG catalog.');
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setLoadingData(true);
    setBannerError(null);
    try {
      const [pgList, roomList] = await Promise.all([listPgProperties(), listRooms()]);
      setProperties(pgList);
      setRooms(roomList);

      if (authReady && user && user.emailVerified) {
        if (isAdmin) {
          const [bkgList, resList, invList, admList] = await Promise.all([
            listBookings(),
            listResidents(),
            listRentInvoices({}),
            listAdmins(),
          ]);
          setBookings(bkgList);
          setResidents(resList);
          setInvoices(invList);
          setAdmins(admList);
        } else {
          const [myBkgs, myInvs] = await Promise.all([
            listBookings(user.uid),
            listRentInvoices({ guestUid: user.uid }),
          ]);
          setBookings(myBkgs);
          setInvoices(myInvs);
          setResidents([]);
          setAdmins([]);
        }
      } else {
        setBookings([]);
        setResidents([]);
        setInvoices([]);
        setAdmins([]);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoadingData(false);
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (!authReady) {
      refreshCatalog();
      return;
    }
    refreshAllData();
  }, [authReady, isAdmin, user?.uid, refreshAllData, refreshCatalog]);

  const handleSignIn = async () => {
    setBannerError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleSignOut = async () => {
    setBannerError(null);
    try {
      await signOut(auth);
      setActiveView('guest-browse');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const handleSeedSampleData = async () => {
    setBannerError(null);
    setSeeding(true);
    try {
      await seedSamplePgPropertiesAndRooms();
      await refreshAllData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to seed sample PGs.');
    } finally {
      setSeeding(false);
    }
  };

  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;
  const unpaidRentCount = invoices.filter(
    (inv) => inv.billingMonth === selectedMonth && inv.status !== 'paid'
  ).length;

  const myBookings = user ? bookings.filter((b) => b.guestUid === user.uid) : [];
  const myInvoices = user ? invoices.filter((inv) => inv.guestUid === user.uid) : [];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900">
      <PgSidebar
        activeView={activeView}
        onSelectView={setActiveView}
        isAdmin={isAdmin}
        pendingBookingsCount={pendingBookingsCount}
        unpaidRentCount={unpaidRentCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                {isAdmin &&
                activeView !== 'guest-browse' &&
                activeView !== 'guest-account'
                  ? 'PG Manager'
                  : 'Guest Portal'}
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display font-semibold text-slate-900">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-slate-600 sm:inline">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In with Google</span>
              </button>
            )}
          </div>
        </header>

        {bannerError && (
          <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs text-red-700">
            <span className="truncate pr-4">{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="font-medium underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="min-h-0 flex-1">
          {loadingData && properties.length === 0 ? (
            <div className="p-6">
              <div className="mx-auto max-w-6xl space-y-4">
                <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeView === 'overview' && isAdmin && (
                <AdminOverview
                  properties={properties}
                  rooms={rooms}
                  bookings={bookings}
                  residents={residents}
                  invoices={invoices}
                  selectedMonth={selectedMonth}
                  onNavigate={setActiveView}
                  onSeedSampleData={handleSeedSampleData}
                  seeding={seeding}
                />
              )}

              {activeView === 'properties' && isAdmin && (
                <PgPropertiesManager
                  properties={properties}
                  rooms={rooms}
                  onRefresh={refreshAllData}
                  onSeedSampleData={handleSeedSampleData}
                  seeding={seeding}
                />
              )}

              {activeView === 'bookings' && isAdmin && (
                <BookingsManager
                  bookings={bookings}
                  rooms={rooms}
                  onRefresh={refreshAllData}
                />
              )}

              {activeView === 'residents' && isAdmin && (
                <ResidentsManager
                  properties={properties}
                  rooms={rooms}
                  residents={residents}
                  invoices={invoices}
                  onRefresh={refreshAllData}
                />
              )}

              {activeView === 'rent' && isAdmin && (
                <MonthlyRentLedger
                  selectedMonth={selectedMonth}
                  onChangeMonth={setSelectedMonth}
                  properties={properties}
                  residents={residents}
                  invoices={invoices}
                  onRefresh={refreshAllData}
                />
              )}

              {activeView === 'staff' && isAdmin && user && (
                <StaffAccessView
                  admins={admins}
                  currentUid={user.uid}
                  onRefresh={refreshAllData}
                />
              )}

              {(activeView === 'guest-browse' || activeView === 'guest-account') && (
                <GuestPortal
                  mode={activeView === 'guest-account' ? 'account' : 'browse'}
                  user={user}
                  onSignIn={handleSignIn}
                  properties={properties}
                  rooms={rooms}
                  myBookings={myBookings}
                  myInvoices={myInvoices}
                  onRefresh={refreshAllData}
                  onSwitchToAccount={() => setActiveView('guest-account')}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
