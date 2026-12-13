import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDaysToDateStr,
  formatTime12h,
  generateTimeSlotsForPeriod,
  getTodayInIST,
} from '../../services/reservationService';
import type {
  DiningTable,
  Reservation,
  RestaurantSettings,
} from '../../types/restaurant';

interface Props {
  reservations: Reservation[];
  tables: DiningTable[];
  settings: RestaurantSettings;
  onSelectReservation: (res: Reservation) => void;
}

type CalendarMode = 'daily' | 'weekly' | 'monthly';

export function AdminCalendarView({
  reservations,
  tables,
  settings,
  onSelectReservation,
}: Props) {
  const [mode, setMode] = useState<CalendarMode>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayInIST());

  const activeTables = useMemo(
    () => tables.filter((t) => t.isActive),
    [tables],
  );

  const dayReservations = useMemo(
    () =>
      reservations
        .filter(
          (r) =>
            r.date === selectedDate &&
            ['pending', 'confirmed', 'completed'].includes(r.status),
        )
        .sort((a, b) => a.time.localeCompare(b.time)),
    [reservations, selectedDate],
  );

  const dayTimeSlots = useMemo(() => {
    const lunch = generateTimeSlotsForPeriod(selectedDate, 'lunch', settings);
    const dinner = generateTimeSlotsForPeriod(selectedDate, 'dinner', settings);
    return [...lunch, ...dinner];
  }, [selectedDate, settings]);

  // Weekly 7 days starting from selectedDate
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const d = addDaysToDateStr(selectedDate, idx);
      const list = reservations.filter(
        (r) => r.date === d && ['pending', 'confirmed', 'completed'].includes(r.status),
      );
      return { date: d, items: list };
    });
  }, [selectedDate, reservations]);

  // Monthly grid for selectedDate's month
  const monthCells = useMemo(() => {
    const [year, month] = selectedDate.split('-').map(Number);
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const startWeekday = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Array<{ date: string | null; dayNum: number | null; items: Reservation[] }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ date: null, dayNum: null, items: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const items = reservations.filter(
        (r) => r.date === dateStr && ['pending', 'confirmed', 'completed'].includes(r.status),
      );
      cells.push({ date: dateStr, dayNum: day, items });
    }
    return cells;
  }, [selectedDate, reservations]);

  const shiftDate = (deltaDays: number) => {
    setSelectedDate((d) => addDaysToDateStr(d, deltaDays));
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDate(mode === 'monthly' ? -30 : mode === 'weekly' ? -7 : -1)}
            aria-label="Previous period"
            className="inline-flex h-9 w-9 items-center justify-center border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            <ChevronLeft size={16} />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white [color-scheme:dark]"
          />
          <button
            type="button"
            onClick={() => shiftDate(mode === 'monthly' ? 30 : mode === 'weekly' ? 7 : 1)}
            aria-label="Next period"
            className="inline-flex h-9 w-9 items-center justify-center border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(getTodayInIST())}
            className="ml-2 border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Today
          </button>
        </div>

        <div className="flex items-center gap-1 border border-slate-700 bg-slate-950 p-1">
          {(['daily', 'weekly', 'monthly'] as CalendarMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                mode === m
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* DAILY VIEW */}
      {mode === 'daily' && (
        <div className="border border-slate-800 bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3 text-xs text-slate-400">
            <span>
              Schedule for <strong className="font-mono text-white">{selectedDate}</strong>
            </span>
            <span className="font-mono tabular-nums">
              {dayReservations.length} bookings ·{' '}
              {dayReservations.reduce((s, r) => s + r.guests, 0)} guests ·{' '}
              {activeTables.length} active tables
            </span>
          </div>

          {dayTimeSlots.length === 0 ? (
            <div className="p-8 text-center text-sm text-rose-300">
              Restaurant is marked closed on {selectedDate}.
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {dayTimeSlots.map((slot) => {
                const slotBookings = dayReservations.filter((r) => r.time === slot);
                const blocked = settings.blockedSlots.find(
                  (b) => b.date === selectedDate && (b.time === 'ALL' || b.time === slot),
                );
                const bookedTableIds = new Set(slotBookings.map((b) => b.tableId));
                const openCount = Math.max(0, activeTables.length - bookedTableIds.size);

                return (
                  <div
                    key={slot}
                    className="grid gap-4 px-5 py-3.5 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-2">
                      <span className="font-mono text-sm font-medium text-white tabular-nums">
                        {formatTime12h(slot)}
                      </span>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {blocked ? 'Blocked' : `${openCount}/${activeTables.length} free`}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 sm:col-span-10">
                      {blocked && (
                        <span className="border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-xs text-rose-300">
                          Blocked: {blocked.reason || 'Unavailable'}
                        </span>
                      )}
                      {slotBookings.length === 0 && !blocked && (
                        <span className="text-xs text-slate-500">All tables open</span>
                      )}
                      {slotBookings.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelectReservation(b)}
                          className={`border px-3 py-1.5 text-left text-xs transition-colors hover:border-amber-400 ${
                            b.status === 'pending'
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          }`}
                        >
                          <span className="font-semibold">{b.customerName}</span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono tabular-nums">{b.guests}p</span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span>{b.tableName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* WEEKLY VIEW */}
      {mode === 'weekly' && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const isClosed = settings.closedDates.includes(day.date);
            const guestCount = day.items.reduce((acc, r) => acc + r.guests, 0);
            return (
              <div
                key={day.date}
                className={`flex min-h-[260px] flex-col border ${
                  day.date === selectedDate
                    ? 'border-amber-500/60 bg-slate-900'
                    : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(day.date);
                    setMode('daily');
                  }}
                  className="border-b border-slate-800 p-3 text-left hover:bg-slate-800/60"
                >
                  <p className="font-mono text-xs font-semibold text-white tabular-nums">
                    {day.date}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                    {isClosed ? 'Closed' : `${day.items.length} bookings · ${guestCount}p`}
                  </p>
                </button>
                <div className="flex-1 space-y-1.5 p-2.5">
                  {day.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectReservation(item)}
                      className="w-full border border-slate-700 bg-slate-950 p-2 text-left text-[11px] hover:border-amber-400"
                    >
                      <p className="font-mono text-amber-400 tabular-nums">
                        {formatTime12h(item.time)}
                      </p>
                      <p className="truncate font-medium text-white">
                        {item.customerName}
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {item.guests}p · {item.tableName}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTHLY VIEW */}
      {mode === 'monthly' && (
        <div className="border border-slate-800 bg-slate-900 p-4">
          <div className="mb-3 grid grid-cols-7 text-center text-xs font-medium text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell, idx) => {
              if (!cell.date) {
                return <div key={`empty-${idx}`} className="h-24 bg-slate-950/30" />;
              }
              const isClosed = settings.closedDates.includes(cell.date);
              const totalGuests = cell.items.reduce((s, r) => s + r.guests, 0);
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.date!);
                    setMode('daily');
                  }}
                  className={`flex h-24 flex-col justify-between border p-2 text-left transition-colors hover:border-amber-400 ${
                    cell.date === selectedDate
                      ? 'border-amber-500 bg-slate-800'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className="font-mono text-xs text-slate-300 tabular-nums">
                    {cell.dayNum}
                  </span>
                  {isClosed ? (
                    <span className="text-[10px] text-rose-400">Closed</span>
                  ) : cell.items.length > 0 ? (
                    <div className="text-[11px] tabular-nums">
                      <p className="font-medium text-amber-400">
                        {cell.items.length} res
                      </p>
                      <p className="text-slate-400">{totalGuests} guests</p>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-600">Open</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
