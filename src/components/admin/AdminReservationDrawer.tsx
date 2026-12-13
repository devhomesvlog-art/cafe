import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  Mail,
  Phone,
  Save,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminDeleteReservationWithAudit,
  adminUpdateReservationDetails,
  adminUpdateReservationStatus,
  formatTime12h,
} from '../../services/reservationService';
import type {
  DiningTable,
  MealPeriod,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  SeatingPreference,
} from '../../types/restaurant';

interface Props {
  reservation: Reservation | null;
  tables: DiningTable[];
  settings: RestaurantSettings;
  actorEmail: string;
  onClose: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const STATUS_BADGE: Record<ReservationStatus, string> = {
  pending: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  confirmed: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  rejected: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  cancelled: 'border-slate-500/40 bg-slate-500/10 text-slate-300',
  completed: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  no_show: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
};

export function AdminReservationDrawer({
  reservation,
  tables,
  settings,
  actorEmail,
  onClose,
  onToast,
}: Props) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('dinner');
  const [guests, setGuests] = useState(2);
  const [tableId, setTableId] = useState('');
  const [seatingPreference, setSeatingPreference] = useState<SeatingPreference>('any');
  const [specialRequests, setSpecialRequests] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!reservation) return;
    setCustomerName(reservation.customerName);
    setCustomerPhone(reservation.customerPhone);
    setCustomerEmail(reservation.customerEmail);
    setDate(reservation.date);
    setTime(reservation.time);
    setMealPeriod(reservation.mealPeriod);
    setGuests(reservation.guests);
    setTableId(reservation.tableId);
    setSeatingPreference(reservation.seatingPreference);
    setSpecialRequests(reservation.specialRequests || '');
    setDietaryNotes(reservation.dietaryNotes || '');
    setAdminNotes(reservation.adminNotes || '');
    setConfirmDelete(false);
  }, [reservation]);

  if (!reservation) return null;

  const handleStatusChange = async (
    status: ReservationStatus,
    arrived?: boolean,
  ) => {
    setBusy(true);
    try {
      const delivery = await adminUpdateReservationStatus({
        reservation,
        status,
        arrived,
        actorEmail,
      });
      const emailMsg = delivery?.email.sent
        ? ` Email sent to ${reservation.customerEmail}.`
        : '';
      onToast(`Reservation ${reservation.reservationCode} marked as ${status}.${emailMsg}`);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Failed to update status.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const selectedTable =
        tables.find((t) => t.id === tableId) || {
          id: reservation.tableId,
          name: reservation.tableName,
        };
      const delivery = await adminUpdateReservationDetails({
        reservation,
        updates: {
          customerName,
          customerPhone,
          customerEmail,
          date,
          time,
          mealPeriod,
          guests,
          tableId: selectedTable.id,
          tableName: selectedTable.name,
          seatingPreference,
          specialRequests,
          dietaryNotes,
          adminNotes,
        },
        settings,
        actorEmail,
      });
      const emailMsg = delivery?.email.sent
        ? ` Update email delivered.`
        : '';
      onToast(`Saved changes to ${reservation.reservationCode}.${emailMsg}`);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Failed to update reservation.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await adminDeleteReservationWithAudit(reservation, actorEmail);
      onToast(`Deleted ${reservation.reservationCode} and logged audit trail.`);
      onClose();
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Failed to delete reservation.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Reservation ${reservation.reservationCode}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-base font-semibold text-amber-400 tabular-nums">
                {reservation.reservationCode}
              </span>
              <span
                className={`border px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[reservation.status]}`}
              >
                {reservation.status.replace('_', '-')}
              </span>
              {reservation.arrived && (
                <span className="border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                  Seated
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {reservation.date} · {formatTime12h(reservation.time)} · {reservation.tableName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 items-center justify-center border border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Quick Status Actions */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Workflow Actions
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {reservation.status !== 'confirmed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('confirmed')}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Check size={13} /> Confirm
                </button>
              )}
              {reservation.status === 'pending' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('rejected')}
                  className="inline-flex items-center gap-1.5 border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <XCircle size={13} /> Reject
                </button>
              )}
              {['pending', 'confirmed'].includes(reservation.status) && !reservation.arrived && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('confirmed', true)}
                  className="inline-flex items-center gap-1.5 border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                >
                  <UserCheck size={13} /> Mark Arrived
                </button>
              )}
              {reservation.status !== 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('completed', true)}
                  className="inline-flex items-center gap-1.5 border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  <Clock size={13} /> Mark Completed
                </button>
              )}
              {reservation.status !== 'no_show' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('no_show', false)}
                  className="inline-flex items-center gap-1.5 border border-orange-500/40 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-300 hover:bg-orange-500/20 disabled:opacity-50"
                >
                  No-Show
                </button>
              )}
              {reservation.status !== 'cancelled' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange('cancelled')}
                  className="inline-flex items-center gap-1.5 border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Contact Summary */}
          <div className="flex flex-wrap gap-4 border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300">
            <a
              href={`tel:${reservation.customerPhone}`}
              className="inline-flex items-center gap-1.5 hover:text-amber-400"
            >
              <Phone size={13} className="text-amber-400" />
              {reservation.customerPhone}
            </a>
            <a
              href={`mailto:${reservation.customerEmail}`}
              className="inline-flex items-center gap-1.5 hover:text-amber-400"
            >
              <Mail size={13} className="text-amber-400" />
              {reservation.customerEmail}
            </a>
            {reservation.occasion && (
              <span className="text-slate-400">Occasion: {reservation.occasion}</span>
            )}
          </div>

          {/* Editable Form */}
          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs text-slate-400">Guest Name</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Phone</span>
                <input
                  type="text"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Email</span>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Date</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400 [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Time (IST)</span>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400 [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Meal Period</span>
                <select
                  value={mealPeriod}
                  onChange={(e) => setMealPeriod(e.target.value as MealPeriod)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                >
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Party Size</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Assigned Table</span>
                <select
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.seatingArea} · up to {t.capacity})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">Seating Preference</span>
                <select
                  value={seatingPreference}
                  onChange={(e) =>
                    setSeatingPreference(e.target.value as SeatingPreference)
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                >
                  <option value="any">Any</option>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs text-slate-400">Dietary Notes</span>
                <input
                  type="text"
                  maxLength={300}
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs text-slate-400">Guest Requests</span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="mt-1 w-full border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs text-amber-400">Internal Staff Notes</span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="VIP notes, seating prep, anniversary dessert..."
                  className="mt-1 w-full border border-amber-500/30 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-4">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300"
                >
                  <Trash2 size={14} /> Delete Booking
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-rose-400" />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
