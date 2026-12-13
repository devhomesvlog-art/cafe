import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Search,
  Settings,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_RESTAURANT_SETTINGS, DEFAULT_TABLES } from '../data/farziData';
import {
  addDaysToDateStr,
  adminMarkAllNotificationsRead,
  adminMarkNotificationRead,
  adminResolveModificationRequest,
  adminSeedDefaultsIfNeeded,
  adminUpdateReservationStatus,
  exportReservationsCsv,
  formatTime12h,
  getTodayInIST,
  subscribeAllReservations,
  subscribeAuditLogs,
  subscribeModificationRequests,
  subscribeNotifications,
  subscribeSettings,
  subscribeStaffAdmins,
  subscribeTables,
} from '../services/reservationService';
import type {
  AdminNotification,
  AdminStaffMember,
  AuditLog,
  DiningTable,
  ModificationRequest,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
} from '../types/restaurant';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AdminCalendarView } from '../components/admin/AdminCalendarView';
import { AdminReservationDrawer } from '../components/admin/AdminReservationDrawer';
import { AdminSettingsView } from '../components/admin/AdminSettingsView';
import { AdminTablesView } from '../components/admin/AdminTablesView';

type AdminTab = 'overview' | 'reservations' | 'calendar' | 'tables' | 'guests' | 'settings';

export function AdminDashboardPage() {
  return (
    <AdminAuthGate>
      {(user, handleSignOut) => (
        <AdminConsole
          actorEmail={(user.email || 'admin').toLowerCase()}
          actorName={user.displayName || user.email || 'Staff'}
          onSignOut={handleSignOut}
        />
      )}
    </AdminAuthGate>
  );
}

function AdminConsole({
  actorEmail,
  actorName,
  onSignOut,
}: {
  actorEmail: string;
  actorName: string;
  onSignOut: () => Promise<void>;
}) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  // Live Firestore collections
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<DiningTable[]>(DEFAULT_TABLES);
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_RESTAURANT_SETTINGS);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [modRequests, setModRequests] = useState<ModificationRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [staffList, setStaffList] = useState<AdminStaffMember[]>([]);

  // Filters & active drawer
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [partyFilter, setPartyFilter] = useState<string>('all');
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    void adminSeedDefaultsIfNeeded(actorEmail);
    const unsubs = [
      subscribeAllReservations(setReservations),
      subscribeTables(setTables),
      subscribeSettings(setSettings),
      subscribeNotifications(setNotifications),
      subscribeModificationRequests(setModRequests),
      subscribeAuditLogs(setAuditLogs),
      subscribeStaffAdmins(setStaffList),
    ];
    return () => unsubs.forEach((u) => u());
  }, [actorEmail]);

  const todayIST = getTodayInIST();
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.read),
    [notifications],
  );
  const openModRequests = useMemo(
    () => modRequests.filter((m) => m.status === 'open'),
    [modRequests],
  );

  // Real-time KPIs
  const kpis = useMemo(() => {
    const todayBookings = reservations.filter((r) => r.date === todayIST);
    const activeToday = todayBookings.filter((r) =>
      ['pending', 'confirmed', 'completed'].includes(r.status),
    );
    const totalSeats = tables
      .filter((t) => t.isActive)
      .reduce((sum, t) => sum + t.capacity, 0);
    const expectedGuestsToday = activeToday.reduce((s, r) => s + r.guests, 0);
    // Estimate dinner/lunch peak occupancy against daily 2-turn seating capacity
    const dailyCapacity = Math.max(1, totalSeats * 2);
    const occupancyRate = Math.min(100, Math.round((expectedGuestsToday / dailyCapacity) * 100));

    return {
      total: reservations.length,
      today: todayBookings.length,
      pending: reservations.filter((r) => r.status === 'pending').length,
      confirmed: reservations.filter((r) => r.status === 'confirmed').length,
      cancelled: reservations.filter((r) => r.status === 'cancelled').length,
      completed: reservations.filter((r) => r.status === 'completed').length,
      expectedGuestsToday,
      occupancyRate,
    };
  }, [reservations, tables, todayIST]);

  // Peak Hour Analytics (real data)
  const peakHours = useMemo(() => {
    const buckets = new Map<string, number>();
    reservations
      .filter((r) => !['cancelled', 'rejected'].includes(r.status))
      .forEach((r) => {
        const hr = r.time.slice(0, 2) + ':00';
        buckets.set(hr, (buckets.get(hr) || 0) + 1);
      });
    const hours = ['12:00', '13:00', '14:00', '19:00', '20:00', '21:00', '22:00'];
    const maxCount = Math.max(1, ...hours.map((h) => buckets.get(h) || 0));
    return hours.map((h) => ({
      hour: h,
      count: buckets.get(h) || 0,
      pct: Math.round(((buckets.get(h) || 0) / maxCount) * 100),
    }));
  }, [reservations]);

  // 7-day booking trend (real data)
  const sevenDayTrend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(todayIST, i));
    const counts = days.map((d) => ({
      date: d.slice(5),
      count: reservations.filter(
        (r) => r.date === d && !['cancelled', 'rejected'].includes(r.status),
      ).length,
    }));
    const max = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, pct: Math.round((c.count / max) * 100) }));
  }, [reservations, todayIST]);

  const filteredReservations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reservations.filter((r) => {
      if (dateFilter && r.date !== dateFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (partyFilter === '1-2' && r.guests > 2) return false;
      if (partyFilter === '3-4' && (r.guests < 3 || r.guests > 4)) return false;
      if (partyFilter === '5+' && r.guests < 5) return false;
      if (q) {
        const hay = `${r.customerName} ${r.customerPhone} ${r.customerEmail} ${r.reservationCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reservations, searchQuery, dateFilter, statusFilter, partyFilter]);

  // Guest CRM aggregation
  const guestDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        name: string;
        phone: string;
        bookings: number;
        totalGuests: number;
        lastDate: string;
        history: Reservation[];
      }
    >();
    reservations.forEach((r) => {
      const key = r.customerEmail.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          email: r.customerEmail,
          name: r.customerName,
          phone: r.customerPhone,
          bookings: 1,
          totalGuests: r.guests,
          lastDate: r.date,
          history: [r],
        });
      } else {
        existing.bookings += 1;
        existing.totalGuests += r.guests;
        if (r.date > existing.lastDate) existing.lastDate = r.date;
        existing.history.push(r);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.bookings - a.bookings);
  }, [reservations]);

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} /> },
    { id: 'reservations', label: 'Reservations', icon: <ListChecks size={16} />, badge: kpis.pending || undefined },
    { id: 'calendar', label: 'Calendar', icon: <CalendarDays size={16} /> },
    { id: 'tables', label: 'Tables & Floor', icon: <Table2 size={16} /> },
    { id: 'guests', label: 'Guests', icon: <Users size={16} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={16} /> },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950 font-sans text-slate-100">
      {/* Sidebar (Desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 lg:flex">
        <div className="border-b border-slate-800 px-6 py-5">
          <p className="font-serif text-xl tracking-[0.2em] text-white">FARZI CAFÉ</p>
          <p className="mt-1 text-xs text-slate-400">Connaught Place · Staff Ops</p>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Admin Navigation">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-amber-400 border border-slate-800'
                    : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-xs text-amber-400 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs">
          <p className="truncate font-medium text-white">{actorName}</p>
          <p className="truncate text-slate-400">{actorEmail}</p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
            >
              <ExternalLink size={12} /> Live Site
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
            >
              <LogOut size={12} /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-4 py-3.5 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-800 text-slate-300 lg:hidden"
            >
              <Menu size={18} />
            </button>
            <div className="text-xs text-slate-400">
              <span>Farzi Café</span>
              <span className="mx-2">/</span>
              <span className="font-medium capitalize text-white">{tab}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => exportReservationsCsv(reservations)}
              className="hidden items-center gap-1.5 border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-amber-400 sm:inline-flex"
            >
              <Download size={13} /> Export CSV
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex h-9 items-center gap-2 border border-slate-800 bg-slate-900 px-3 text-xs text-slate-200 hover:border-slate-700"
              >
                <Bell size={14} className={unreadNotifs.length > 0 ? 'text-amber-400' : 'text-slate-400'} />
                <span className="font-mono tabular-nums">{unreadNotifs.length}</span>
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 border border-slate-800 bg-slate-900 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-white">Staff Alerts</span>
                    {unreadNotifs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => adminMarkAllNotificationsRead(notifications)}
                        className="text-amber-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-slate-800 overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="p-4 text-xs text-slate-500">No notifications yet.</p>
                    )}
                    {notifications.slice(0, 20).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void adminMarkNotificationRead(n.id);
                          const match = reservations.find((r) => r.id === n.reservationId);
                          if (match) setSelectedReservation(match);
                          setNotifOpen(false);
                        }}
                        className={`block w-full px-4 py-3 text-left text-xs hover:bg-slate-800 ${
                          n.read ? 'opacity-60' : 'bg-slate-900'
                        }`}
                      >
                        <p className="font-medium text-white">{n.title}</p>
                        <p className="mt-0.5 text-slate-400">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-black/70 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex w-64 flex-col border-r border-slate-800 bg-slate-950 p-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <span className="font-serif text-lg tracking-widest text-white">FARZI CAFÉ</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="text-slate-400"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="mt-4 flex-1 space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-sm ${
                      tab === item.id ? 'bg-slate-900 text-amber-400' : 'text-slate-300'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="border-t border-slate-800 pt-3 text-left text-xs text-rose-400"
              >
                Sign Out ({actorEmail})
              </button>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 border px-4 py-3 text-xs shadow-xl ${
              toast.tone === 'error'
                ? 'border-rose-500/40 bg-rose-950 text-rose-200'
                : 'border-emerald-500/40 bg-slate-900 text-emerald-200'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {/* Workspace Viewport */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Total Reservations', val: kpis.total, sub: `${kpis.completed} completed` },
                  { label: "Today's Reservations", val: kpis.today, sub: `${kpis.expectedGuestsToday} guests expected` },
                  { label: 'Pending Approval', val: kpis.pending, sub: `${kpis.confirmed} confirmed overall` },
                  { label: "Today's Occupancy Rate", val: `${kpis.occupancyRate}%`, sub: `${kpis.cancelled} cancelled overall` },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="border border-slate-800 bg-slate-900 p-5"
                  >
                    <p className="text-xs text-slate-400">{card.label}</p>
                    <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
                      {card.val}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">{card.sub}</p>
                  </div>
                ))}
              </div>

              {/* Analytics Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-semibold text-white">Peak Hour Distribution</h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Active reservations grouped by hour (IST)
                  </p>
                  <div className="mt-6 flex h-40 items-end gap-3">
                    {peakHours.map((item) => (
                      <div key={item.hour} className="flex flex-1 flex-col items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {item.count}
                        </span>
                        <div className="flex h-24 w-full items-end bg-slate-950">
                          <div
                            style={{ height: `${Math.max(4, item.pct)}%` }}
                            className="w-full bg-amber-500/80 transition-all"
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">
                          {item.hour.slice(0, 2)}h
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-semibold text-white">Upcoming 7-Day Volume</h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Confirmed and pending bookings starting {todayIST}
                  </p>
                  <div className="mt-6 flex h-40 items-end gap-3">
                    {sevenDayTrend.map((item) => (
                      <div key={item.date} className="flex flex-1 flex-col items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {item.count}
                        </span>
                        <div className="flex h-24 w-full items-end bg-slate-950">
                          <div
                            style={{ height: `${Math.max(4, item.pct)}%` }}
                            className="w-full bg-emerald-500/75 transition-all"
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">
                          {item.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pending & Modification Requests + Recent Activity */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="border border-slate-800 bg-slate-900 p-5 lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-semibold text-white">
                      Action Queue (Pending Approval)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('reservations')}
                      className="text-xs text-amber-400 hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="divide-y divide-slate-800">
                    {reservations.filter((r) => r.status === 'pending').length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        No pending reservations awaiting approval.
                      </p>
                    ) : (
                      reservations
                        .filter((r) => r.status === 'pending')
                        .slice(0, 6)
                        .map((r) => (
                          <div
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                          >
                            <div>
                              <p className="font-medium text-white">
                                {r.customerName}{' '}
                                <span className="font-mono text-amber-400">
                                  ({r.reservationCode})
                                </span>
                              </p>
                              <p className="mt-0.5 text-slate-400 tabular-nums">
                                {r.date} at {formatTime12h(r.time)} · {r.guests} guests · {r.tableName}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminUpdateReservationStatus({
                                    reservation: r,
                                    status: 'confirmed',
                                    actorEmail,
                                  });
                                  showToast(`Confirmed ${r.reservationCode}.`);
                                }}
                                className="inline-flex items-center gap-1 bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
                              >
                                <Check size={12} /> Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedReservation(r)}
                                className="border border-slate-700 px-3 py-1.5 text-slate-300 hover:border-amber-400"
                              >
                                Inspect
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div className="border border-slate-800 bg-slate-900 p-5 lg:col-span-5">
                  <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-white">
                    Modification Requests & Audit Trail
                  </h3>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {openModRequests.map((m) => (
                      <div
                        key={m.id}
                        className="border border-amber-500/30 bg-amber-500/10 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-amber-300">
                            {m.reservationCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => adminResolveModificationRequest(m.id)}
                            className="text-xs text-white underline"
                          >
                            Mark Resolved
                          </button>
                        </div>
                        <p className="mt-1 text-slate-200">
                          Requested: {m.requestedDate} at {formatTime12h(m.requestedTime)} ({m.requestedGuests}p)
                        </p>
                        <p className="mt-0.5 text-slate-400">{m.notes}</p>
                      </div>
                    ))}
                    {auditLogs.slice(0, 6).map((log) => (
                      <div
                        key={log.id}
                        className="border-b border-slate-800/70 pb-2 text-slate-400"
                      >
                        <span className="font-mono text-slate-300">{log.reservationCode || log.reservationId}</span>
                        {' · '}
                        <span>{log.details}</span>
                      </div>
                    ))}
                    {openModRequests.length === 0 && auditLogs.length === 0 && (
                      <p className="py-6 text-center text-slate-500">
                        No recent audit events.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESERVATION MANAGEMENT */}
          {tab === 'reservations' && (
            <div className="space-y-4">
              <div className="grid gap-3 border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 lg:grid-cols-5">
                <label className="relative lg:col-span-2">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, email, or FRZ-ID..."
                    className="w-full border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-amber-400"
                  />
                </label>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white [color-scheme:dark]"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rejected">Rejected</option>
                  <option value="no_show">No-Show</option>
                </select>

                <select
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value)}
                  className="border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="all">Any Party Size</option>
                  <option value="1-2">1–2 Guests</option>
                  <option value="3-4">3–4 Guests</option>
                  <option value="5+">5+ Guests</option>
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-800 bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">ID</th>
                      <th className="px-4 py-3 font-medium">Guest</th>
                      <th className="px-4 py-3 font-medium">Date & Time</th>
                      <th className="px-4 py-3 font-medium">Party</th>
                      <th className="px-4 py-3 font-medium">Table</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredReservations.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                          No reservations match the selected filters.
                        </td>
                      </tr>
                    )}
                    {filteredReservations.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedReservation(r)}
                        className="cursor-pointer hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 font-mono font-medium text-amber-400 tabular-nums">
                          {r.reservationCode}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">{r.customerName}</p>
                          <p className="text-slate-400">{r.customerPhone}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-200 tabular-nums">
                          {r.date} · {formatTime12h(r.time)}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                          {r.guests}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {r.tableName} ({r.seatingPreference})
                        </td>
                        <td className="px-4 py-3 capitalize">
                          <span className="text-slate-200">{r.status.replace('_', '-')}</span>
                          {r.arrived && (
                            <span className="ml-1.5 text-emerald-400">· Arrived</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedReservation(r);
                            }}
                            className="border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:border-amber-400"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: CALENDAR */}
          {tab === 'calendar' && (
            <AdminCalendarView
              reservations={reservations}
              tables={tables}
              settings={settings}
              onSelectReservation={setSelectedReservation}
            />
          )}

          {/* TAB 4: TABLES */}
          {tab === 'tables' && (
            <AdminTablesView tables={tables} onToast={showToast} />
          )}

          {/* TAB 5: GUESTS DIRECTORY */}
          {tab === 'guests' && (
            <div className="overflow-x-auto border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Guest Name</th>
                    <th className="px-4 py-3 font-medium">Contact</th>
                    <th className="px-4 py-3 font-medium">Bookings</th>
                    <th className="px-4 py-3 font-medium">Total Guests</th>
                    <th className="px-4 py-3 font-medium">Latest Visit</th>
                    <th className="px-4 py-3 text-right font-medium">Latest Booking</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {guestDirectory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        Guest records will populate automatically as reservations arrive.
                      </td>
                    </tr>
                  )}
                  {guestDirectory.map((g) => (
                    <tr key={g.email} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-white">{g.name}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {g.email} · {g.phone}
                      </td>
                      <td className="px-4 py-3 font-mono text-amber-400 tabular-nums">
                        {g.bookings}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                        {g.totalGuests}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                        {g.lastDate}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReservation(g.history[0])}
                          className="border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:border-amber-400"
                        >
                          View {g.history[0].reservationCode}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 6: SETTINGS */}
          {tab === 'settings' && (
            <AdminSettingsView
              settings={settings}
              staffList={staffList}
              actorEmail={actorEmail}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Reservation Slide-Over Detail Drawer */}
      <AdminReservationDrawer
        reservation={selectedReservation}
        tables={tables}
        settings={settings}
        actorEmail={actorEmail}
        onClose={() => setSelectedReservation(null)}
        onToast={showToast}
      />
    </div>
  );
}
