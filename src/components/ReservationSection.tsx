import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Download,
  Edit3,
  Loader2,
  Mail,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DEFAULT_RESTAURANT_SETTINGS,
  DEFAULT_TABLES,
  RESTAURANT_LOCATION,
} from '../data/farziData';
import {
  addDaysToDateStr,
  computeSlotAvailability,
  createReservationAtomic,
  formatTime12h,
  getEffectiveHoursForDate,
  getTodayInIST,
  type NotificationDeliveryResult,
  subscribeLookup,
  subscribeSettings,
  subscribeSlotLocksByDate,
  subscribeTables,
} from '../services/reservationService';
import type {
  DiningTable,
  MealPeriod,
  Reservation,
  ReservationLookup,
  ReservationStatus,
  RestaurantSettings,
  SeatingPreference,
  SlotLock,
} from '../types/restaurant';
import { Reveal } from './MotionPrimitives';

type BookingStep = 1 | 2 | 3 | 4 | 5;

const OCCASIONS = [
  'None',
  'Birthday Celebration',
  'Anniversary',
  'Business Hosting',
  'Date Night',
  'Family Gathering',
];

function StatusLabel({ status }: { status: ReservationStatus }) {
  const styles: Record<ReservationStatus, { label: string; cls: string }> = {
    pending: { label: 'Pending Restaurant Approval', cls: 'text-gold border-gold/40 bg-gold/10' },
    confirmed: { label: 'Confirmed', cls: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10' },
    rejected: { label: 'Declined', cls: 'text-rose-300 border-rose-400/40 bg-rose-500/10' },
    cancelled: { label: 'Cancelled', cls: 'text-stone border-stone/40 bg-stone/10' },
    completed: { label: 'Completed', cls: 'text-sky-300 border-sky-400/40 bg-sky-500/10' },
    no_show: { label: 'No-Show', cls: 'text-amber-300 border-amber-400/40 bg-amber-500/10' },
  };
  const cfg = styles[status];
  return (
    <span className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-medium tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function downloadReservationPass(details: {
  code: string;
  name: string;
  date: string;
  time: string;
  guests: number;
  tableName: string;
  seating: string;
  status: string;
}) {
  const lines = [
    'FARZI CAFÉ — CONNAUGHT PLACE, NEW DELHI',
    'TABLE RESERVATION PASS',
    '==========================================',
    `Reservation ID : ${details.code}`,
    `Status         : ${details.status.toUpperCase()}`,
    `Guest Name     : ${details.name}`,
    `Date           : ${details.date}`,
    `Time           : ${formatTime12h(details.time)} (IST)`,
    `Party Size     : ${details.guests} guests`,
    `Assigned Table : ${details.tableName}`,
    `Seating Area   : ${details.seating}`,
    '==========================================',
    'Address: E-38/39, Inner Circle, Connaught Place, New Delhi 110001',
    `Phone: ${RESTAURANT_LOCATION.phone}`,
  ].join('\n');

  const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Farzi-Cafe-${details.code}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ReservationSection() {
  const [step, setStep] = useState<BookingStep>(1);

  // Live Firestore state
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_RESTAURANT_SETTINGS);
  const [tables, setTables] = useState<DiningTable[]>(DEFAULT_TABLES);
  const [slotLocks, setSlotLocks] = useState<SlotLock[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);

  // Step 1-3 form state
  const todayIST = getTodayInIST();
  const [date, setDate] = useState<string>(todayIST);
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('dinner');
  const [guests, setGuests] = useState<number>(2);
  const [seatingPreference, setSeatingPreference] = useState<SeatingPreference>('any');
  const [occasion, setOccasion] = useState<string>('None');
  const [selectedTime, setSelectedTime] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Submission & confirmation state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Reservation | null>(null);
  const [liveConfirmedStatus, setLiveConfirmedStatus] = useState<ReservationLookup | null>(null);
  const [notificationResult, setNotificationResult] = useState<NotificationDeliveryResult | null>(null);

  useEffect(() => {
    const unsubSettings = subscribeSettings(setSettings);
    const unsubTables = subscribeTables(setTables);
    return () => {
      unsubSettings();
      unsubTables();
    };
  }, []);

  useEffect(() => {
    setLoadingSlots(true);
    const unsub = subscribeSlotLocksByDate(date, (locks) => {
      setSlotLocks(locks);
      setLoadingSlots(false);
    });
    return () => unsub();
  }, [date]);

  // Live subscription on confirmed booking so guest sees real-time status updates
  useEffect(() => {
    if (!confirmedBooking?.lookupKey) return;
    const unsub = subscribeLookup(confirmedBooking.lookupKey, (rec) => {
      if (rec) setLiveConfirmedStatus(rec);
    });
    return () => unsub();
  }, [confirmedBooking?.lookupKey]);

  const maxDateIST = useMemo(
    () => addDaysToDateStr(todayIST, settings.advanceBookingDays),
    [todayIST, settings.advanceBookingDays],
  );

  const effectiveHours = useMemo(
    () => getEffectiveHoursForDate(date, settings),
    [date, settings],
  );

  const availabilitySlots = useMemo(
    () =>
      computeSlotAvailability({
        date,
        mealPeriod,
        guests,
        seatingPreference,
        settings,
        tables,
        slotLocks,
      }),
    [date, mealPeriod, guests, seatingPreference, settings, tables, slotLocks],
  );

  const selectedSlotObj = useMemo(
    () => availabilitySlots.find((s) => s.time === selectedTime),
    [availabilitySlots, selectedTime],
  );

  // Clear selected time if it becomes unavailable due to real-time lock or filter change
  useEffect(() => {
    if (
      selectedTime &&
      (!selectedSlotObj ||
        selectedSlotObj.status === 'booked' ||
        selectedSlotObj.status === 'blocked' ||
        selectedSlotObj.status === 'past')
    ) {
      setSelectedTime('');
    }
  }, [selectedTime, selectedSlotObj]);

  const validateGuestInfo = (): boolean => {
    const errs: Record<string, string> = {};
    if (customerName.trim().length < 2) {
      errs.customerName = 'Please enter your full name (at least 2 characters).';
    }
    const phoneDigits = customerPhone.replace(/[^\d+]/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 20) {
      errs.customerPhone = 'Please enter a valid contact phone number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      errs.customerEmail = 'Please enter a valid email address.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleConfirmBooking = async () => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await createReservationAtomic({
        customerName,
        customerPhone,
        customerEmail,
        date,
        time: selectedTime,
        mealPeriod,
        guests,
        seatingPreference,
        occasion: occasion === 'None' ? '' : occasion,
        specialRequests,
        dietaryNotes,
      });
      setConfirmedBooking(result.reservation);
      setNotificationResult(result.notificationResult);
      setStep(5);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to complete your reservation right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetBookingFlow = () => {
    setConfirmedBooking(null);
    setLiveConfirmedStatus(null);
    setNotificationResult(null);
    setSelectedTime('');
    setSubmitError(null);
    setStep(1);
  };

  const enabledAreas = settings.seatingAreas.filter((a) => a.enabled);
  const displayStatus = liveConfirmedStatus?.status || confirmedBooking?.status;
  const displayTable = liveConfirmedStatus?.tableName || confirmedBooking?.tableName;

  const stepLabels = [
    { num: 1, title: 'Details' },
    { num: 2, title: 'Table & Time' },
    { num: 3, title: 'Guest Info' },
    { num: 4, title: 'Review' },
    { num: 5, title: 'Confirmed' },
  ];

  return (
    <section
      id="reservations"
      className="relative bg-burgundy bg-[radial-gradient(ellipse_at_85%_10%,rgba(182,154,104,0.14),transparent_55%),radial-gradient(ellipse_at_0%_100%,rgba(59,18,25,0.9),transparent_60%)] px-6 py-24 text-ivory lg:px-12 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Editorial Column */}
          <div className="lg:col-span-4">
            <Reveal>
              <p className="eyebrow">Table Reservations</p>
              <h2 className="mt-4 font-serif text-5xl leading-[0.95] lg:text-7xl">
                Reserve <em className="text-gold">a table.</em>
              </h2>
              <p className="mt-6 text-sm leading-relaxed text-ivory/80">
                Live availability synchronized directly with our Connaught Place dining room. Select your seating preference, inspect open tables, and receive an instant reservation ID.
              </p>

              <div className="mt-8 space-y-3.5 rounded-[2rem] border border-gold/25 bg-burgundy-deep/60 p-6 text-xs text-ivory/80">
                <div className="flex justify-between">
                  <span className="text-gold">Lunch Service</span>
                  <span className="font-mono tabular-nums">
                    {formatTime12h(settings.lunchStart)} – {formatTime12h(settings.lunchEnd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gold">Dinner Service</span>
                  <span className="font-mono tabular-nums">
                    {formatTime12h(settings.dinnerStart)} – {formatTime12h(settings.dinnerEnd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gold">Seating Duration</span>
                  <span className="font-mono tabular-nums">
                    {settings.bookingDurationMinutes} mins · IST
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gold">Direct Concierge</span>
                  <a href={`tel:${RESTAURANT_LOCATION.phone}`} className="underline hover:text-gold">
                    {RESTAURANT_LOCATION.phone}
                  </a>
                </div>
              </div>

              <p className="mt-6 rounded-3xl bg-obsidian/25 px-6 py-4 text-xs leading-relaxed text-ivory/70">
                For party changes or cancellations after booking, please call our Connaught Place host desk directly.
              </p>
            </Reveal>
          </div>

          {/* Right Interactive Booking Engine */}
          <div className="lg:col-span-8">
            <div className="relative overflow-hidden rounded-[2.5rem] border border-gold/25 bg-gradient-to-b from-charcoal to-obsidian p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)] sm:p-10 lg:p-12">
                  {/* Step Indicator */}
                  <nav aria-label="Booking progress" className="mb-10">
                    <ol className="flex items-center">
                      {stepLabels.map((s, i) => {
                        const isActive = step === s.num;
                        const isDone = step > s.num;
                        return (
                          <li
                            key={s.num}
                            className={`flex items-center ${i < stepLabels.length - 1 ? 'flex-1' : ''}`}
                          >
                            <div className="flex flex-col items-center gap-2">
                              <span
                                className={`inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono text-xs tabular-nums transition-all duration-300 ${
                                  isActive
                                    ? 'scale-110 border-gold bg-gold text-obsidian shadow-[0_0_0_6px_rgba(182,154,104,0.18)]'
                                    : isDone
                                      ? 'border-gold/70 bg-gold/15 text-gold'
                                      : 'border-ivory/15 bg-obsidian/50 text-stone/60'
                                }`}
                              >
                                {isDone ? <Check size={15} /> : s.num}
                              </span>
                              <span
                                className={`hidden text-[10px] uppercase tracking-[0.16em] sm:block ${
                                  isActive ? 'font-semibold text-gold' : isDone ? 'text-ivory/80' : 'text-stone/50'
                                }`}
                              >
                                {s.title}
                              </span>
                            </div>
                            {i < stepLabels.length - 1 && (
                              <span
                                aria-hidden="true"
                                className={`mx-2 mb-0 h-[3px] flex-1 rounded-full transition-colors duration-500 sm:mb-6 ${
                                  isDone ? 'bg-gold/70' : 'bg-ivory/10'
                                }`}
                              />
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </nav>

                  <AnimatePresence mode="wait">
                    {/* STEP 1: BOOKING DETAILS */}
                    {step === 1 && (
                      <motion.div
                        key="step-1"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-7"
                      >
                        <div>
                          <h3 className="font-serif text-3xl text-ivory">
                            Select your dining preferences
                          </h3>
                          <p className="mt-1 text-xs text-stone">
                            All times are in India Standard Time (Asia/Kolkata).
                          </p>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2">
                          <label className="block">
                            <span className="flex items-center gap-2 text-xs font-medium tracking-wider text-gold">
                              <Calendar size={14} /> Date
                            </span>
                            <input
                              type="date"
                              value={date}
                              min={todayIST}
                              max={maxDateIST}
                              onChange={(e) => setDate(e.target.value)}
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15 [color-scheme:dark]"
                            />
                            {effectiveHours.isClosed && (
                              <p className="mt-1.5 text-xs text-rose-300">
                                Restaurant is closed on this date. Please select another day.
                              </p>
                            )}
                            {effectiveHours.label && !effectiveHours.isClosed && (
                              <p className="mt-1.5 text-xs text-gold">
                                Special service: {effectiveHours.label}
                              </p>
                            )}
                          </label>

                          <label className="block">
                            <span className="flex items-center gap-2 text-xs font-medium tracking-wider text-gold">
                              <Users size={14} /> Party Size
                            </span>
                            <select
                              value={guests}
                              onChange={(e) => setGuests(Number(e.target.value))}
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            >
                              {Array.from(
                                { length: settings.maxGuestsPerBooking },
                                (_, i) => i + 1,
                              ).map((num) => (
                                <option key={num} value={num} className="bg-obsidian text-ivory">
                                  {num} {num === 1 ? 'Guest' : 'Guests'}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div>
                          <span className="block text-xs font-medium tracking-wider text-gold">
                            Dining Service
                          </span>
                          <div className="mt-2 grid grid-cols-2 gap-3">
                            {(['lunch', 'dinner'] as MealPeriod[]).map((period) => (
                              <button
                                key={period}
                                type="button"
                                onClick={() => setMealPeriod(period)}
                                className={`rounded-3xl border p-4 text-left transition-colors ${
                                  mealPeriod === period
                                    ? 'border-gold bg-gold/15 text-ivory'
                                    : 'border-ivory/20 bg-charcoal/50 text-ivory/75 hover:border-gold/50'
                                }`}
                              >
                                <span className="block font-serif text-xl capitalize">
                                  {period}
                                </span>
                                <span className="mt-0.5 block font-mono text-[11px] text-gold tabular-nums">
                                  {period === 'lunch'
                                    ? `${formatTime12h(effectiveHours.lunchStart)} – ${formatTime12h(effectiveHours.lunchEnd)}`
                                    : `${formatTime12h(effectiveHours.dinnerStart)} – ${formatTime12h(effectiveHours.dinnerEnd)}`}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="block text-xs font-medium tracking-wider text-gold">
                            Seating Preference
                          </span>
                          <div className="mt-2 grid gap-3 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => setSeatingPreference('any')}
                              className={`rounded-3xl border p-4 text-left transition-colors ${
                                seatingPreference === 'any'
                                  ? 'border-gold bg-gold/15 text-ivory'
                                  : 'border-ivory/20 bg-charcoal/50 text-ivory/75 hover:border-gold/50'
                              }`}
                            >
                              <span className="block text-sm font-medium">Best Available Seating</span>
                              <span className="mt-0.5 block text-xs text-stone">
                                Priority allocation across indoor & terrace tables
                              </span>
                            </button>
                            {enabledAreas.map((area) => (
                              <button
                                key={area.id}
                                type="button"
                                onClick={() => setSeatingPreference(area.id)}
                                className={`rounded-3xl border p-4 text-left transition-colors ${
                                  seatingPreference === area.id
                                    ? 'border-gold bg-gold/15 text-ivory'
                                    : 'border-ivory/20 bg-charcoal/50 text-ivory/75 hover:border-gold/50'
                                }`}
                              >
                                <span className="block text-sm font-medium">{area.label}</span>
                                <span className="mt-0.5 line-clamp-1 block text-xs text-stone">
                                  {area.description}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <label className="block">
                          <span className="flex items-center gap-2 text-xs font-medium tracking-wider text-gold">
                            <Sparkles size={14} /> Special Occasion (Optional)
                          </span>
                          <select
                            value={occasion}
                            onChange={(e) => setOccasion(e.target.value)}
                            className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                          >
                            {OCCASIONS.map((occ) => (
                              <option key={occ} value={occ} className="bg-obsidian text-ivory">
                                {occ}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="flex justify-end pt-2">
                          <button
                            type="button"
                            disabled={effectiveHours.isClosed}
                            onClick={() => setStep(2)}
                            className="rounded-full bg-gold px-9 py-4 shadow-[0_14px_30px_-12px_rgba(182,154,104,0.6)] text-xs font-semibold tracking-[0.16em] text-obsidian transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Check Available Times
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* STEP 2: AVAILABLE TIME SLOTS & TABLES */}
                    {step === 2 && (
                      <motion.div
                        key="step-2"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-6"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-4">
                          <div>
                            <h3 className="font-serif text-3xl text-ivory">
                              Live Table Availability
                            </h3>
                            <p className="mt-1 text-xs text-stone">
                              {date} · {mealPeriod === 'lunch' ? 'Lunch' : 'Dinner'} · {guests}{' '}
                              {guests === 1 ? 'Guest' : 'Guests'}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-[11px] text-stone">
                            <span>Available</span>
                            <span>·</span>
                            <span className="text-gold">Limited</span>
                            <span>·</span>
                            <span className="text-ivory/40">Booked / Closed</span>
                          </div>
                        </div>

                        {loadingSlots ? (
                          <div className="flex items-center justify-center py-12 text-sm text-stone">
                            <Loader2 size={18} className="mr-2 animate-spin text-gold" />
                            Checking live dining room capacity...
                          </div>
                        ) : availabilitySlots.length === 0 ? (
                          <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-6 text-sm text-rose-200">
                            No seating times are open for this date or service. Please adjust your date or meal period.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                            {availabilitySlots.map((slot) => {
                              const isUnavailable =
                                slot.status === 'booked' ||
                                slot.status === 'blocked' ||
                                slot.status === 'past';
                              const isSelected = selectedTime === slot.time;

                              return (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={isUnavailable}
                                  onClick={() => setSelectedTime(slot.time)}
                                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                                    isUnavailable
                                      ? 'cursor-not-allowed border-ivory/10 bg-charcoal/30 text-ivory/30'
                                      : isSelected
                                        ? 'border-gold bg-gold text-obsidian shadow-lg'
                                        : slot.status === 'limited'
                                          ? 'border-gold/50 bg-gold/10 text-ivory hover:border-gold'
                                          : 'border-ivory/25 bg-charcoal text-ivory hover:border-gold'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-sm font-semibold tabular-nums">
                                      {formatTime12h(slot.time)}
                                    </span>
                                    <Clock size={13} className="opacity-60" />
                                  </div>
                                  <span
                                    className={`mt-1 block text-[11px] ${
                                      isSelected
                                        ? 'text-obsidian/80'
                                        : isUnavailable
                                          ? 'text-ivory/35'
                                          : slot.status === 'limited'
                                            ? 'text-gold'
                                            : 'text-stone'
                                    }`}
                                  >
                                    {slot.status === 'available' &&
                                      `${slot.availableTables.length} tables open`}
                                    {slot.status === 'limited' &&
                                      `Only ${slot.availableTables.length} left`}
                                    {slot.status === 'booked' && 'Fully booked'}
                                    {slot.status === 'blocked' && 'Blocked'}
                                    {slot.status === 'past' && 'Passed'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {selectedSlotObj && selectedSlotObj.availableTables.length > 0 && (
                          <div className="rounded-3xl border border-gold/30 bg-charcoal/60 p-5 text-xs text-ivory/85">
                            <span className="font-medium text-gold">Matched Seating: </span>
                            {selectedSlotObj.availableTables[0].name} (Up to{' '}
                            {selectedSlotObj.availableTables[0].capacity} guests ·{' '}
                            {selectedSlotObj.availableTables[0].seatingArea})
                            {selectedSlotObj.availableTables[0].notes
                              ? ` — ${selectedSlotObj.availableTables[0].notes}`
                              : ''}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="rounded-full border border-ivory/25 px-6 py-3.5 text-xs tracking-wider text-ivory/80 hover:border-gold hover:text-gold"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            disabled={!selectedTime}
                            onClick={() => setStep(3)}
                            className="rounded-full bg-gold px-9 py-4 shadow-[0_14px_30px_-12px_rgba(182,154,104,0.6)] text-xs font-semibold tracking-[0.16em] text-obsidian transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Continue to Guest Info
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* STEP 3: CUSTOMER INFORMATION */}
                    {step === 3 && (
                      <motion.div
                        key="step-3"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-6"
                      >
                        <div>
                          <h3 className="font-serif text-3xl text-ivory">
                            Guest Contact Details
                          </h3>
                          <p className="mt-1 text-xs text-stone">
                            Used for your reservation confirmation and real-time status lookup.
                          </p>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                          <label className="block sm:col-span-2">
                            <span className="text-xs font-medium tracking-wider text-gold">
                              Full Name *
                            </span>
                            <input
                              type="text"
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder="e.g., Ananya Sharma"
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            />
                            {formErrors.customerName && (
                              <span className="mt-1 block text-xs text-rose-300">
                                {formErrors.customerName}
                              </span>
                            )}
                          </label>

                          <label className="block">
                            <span className="text-xs font-medium tracking-wider text-gold">
                              Phone Number *
                            </span>
                            <input
                              type="tel"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              placeholder="+91 98100 00000"
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            />
                            {formErrors.customerPhone && (
                              <span className="mt-1 block text-xs text-rose-300">
                                {formErrors.customerPhone}
                              </span>
                            )}
                          </label>

                          <label className="block">
                            <span className="text-xs font-medium tracking-wider text-gold">
                              Email Address *
                            </span>
                            <input
                              type="email"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              placeholder="ananya@example.com"
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            />
                            {formErrors.customerEmail && (
                              <span className="mt-1 block text-xs text-rose-300">
                                {formErrors.customerEmail}
                              </span>
                            )}
                          </label>

                          <label className="block sm:col-span-2">
                            <span className="text-xs font-medium tracking-wider text-gold">
                              Dietary Restrictions / Allergies (Optional)
                            </span>
                            <input
                              type="text"
                              maxLength={300}
                              value={dietaryNotes}
                              onChange={(e) => setDietaryNotes(e.target.value)}
                              placeholder="e.g., Nut allergy, Jain preparation, gluten-free"
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            />
                          </label>

                          <label className="block sm:col-span-2">
                            <span className="text-xs font-medium tracking-wider text-gold">
                              Special Requests or Celebration Notes (Optional)
                            </span>
                            <textarea
                              rows={3}
                              maxLength={500}
                              value={specialRequests}
                              onChange={(e) => setSpecialRequests(e.target.value)}
                              placeholder="Quiet booth preference, dessert candle note, accessibility request..."
                              className="mt-2 w-full rounded-2xl border border-ivory/15 bg-obsidian/70 px-5 py-3.5 text-sm text-ivory outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                            />
                          </label>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="rounded-full border border-ivory/25 px-6 py-3.5 text-xs tracking-wider text-ivory/80 hover:border-gold hover:text-gold"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (validateGuestInfo()) setStep(4);
                            }}
                            className="rounded-full bg-gold px-9 py-4 shadow-[0_14px_30px_-12px_rgba(182,154,104,0.6)] text-xs font-semibold tracking-[0.16em] text-obsidian transition-colors hover:bg-ivory"
                          >
                            Review Booking
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* STEP 4: BOOKING REVIEW */}
                    {step === 4 && (
                      <motion.div
                        key="step-4"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-6"
                      >
                        <div>
                          <h3 className="font-serif text-3xl text-ivory">
                            Review Your Reservation
                          </h3>
                          <p className="mt-1 text-xs text-stone">
                            Please confirm your details below. Availability will be locked atomically upon submission.
                          </p>
                        </div>

                        <div className="divide-y divide-gold/20 overflow-hidden rounded-2xl border border-gold/30 bg-charcoal/40">
                          <div className="flex items-center justify-between p-4">
                            <div>
                              <p className="text-xs text-gold">Date, Time & Party</p>
                              <p className="mt-1 text-sm text-ivory">
                                {date} · {formatTime12h(selectedTime)} ({mealPeriod}) · {guests}{' '}
                                {guests === 1 ? 'Guest' : 'Guests'}
                              </p>
                              <p className="mt-0.5 text-xs text-stone">
                                Seating: {seatingPreference === 'any' ? 'Best Available' : seatingPreference}
                                {occasion !== 'None' ? ` · Occasion: ${occasion}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-gold hover:bg-gold/10"
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                          </div>

                          <div className="flex items-center justify-between p-4">
                            <div>
                              <p className="text-xs text-gold">Guest Contact</p>
                              <p className="mt-1 text-sm text-ivory">{customerName}</p>
                              <p className="mt-0.5 text-xs text-stone">
                                {customerPhone} · {customerEmail}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStep(3)}
                              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-gold hover:bg-gold/10"
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                          </div>

                          {(dietaryNotes || specialRequests) && (
                            <div className="p-4">
                              <p className="text-xs text-gold">Notes & Dietary</p>
                              {dietaryNotes && (
                                <p className="mt-1 text-xs text-ivory/90">
                                  Dietary: {dietaryNotes}
                                </p>
                              )}
                              {specialRequests && (
                                <p className="mt-1 text-xs text-ivory/90">
                                  Requests: {specialRequests}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {submitError && (
                          <div
                            role="alert"
                            className="flex items-start gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-200"
                          >
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            <span>{submitError}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setStep(3)}
                            className="rounded-full border border-ivory/25 px-6 py-3.5 text-xs tracking-wider text-ivory/80 hover:border-gold hover:text-gold"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={handleConfirmBooking}
                            className="inline-flex items-center gap-2 rounded-full bg-gold px-9 py-4 shadow-[0_14px_30px_-12px_rgba(182,154,104,0.6)] text-xs font-semibold tracking-[0.16em] text-obsidian transition-colors hover:bg-ivory disabled:opacity-60"
                          >
                            {submitting && <Loader2 size={14} className="animate-spin" />}
                            {submitting ? 'Securing Table...' : 'Submit Reservation'}
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* STEP 5: RESERVATION CONFIRMATION (AFTER REAL DB SAVE) */}
                    {step === 5 && confirmedBooking && (
                      <motion.div
                        key="step-5"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35 }}
                        className="space-y-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gold/25 pb-5">
                          <div>
                            <p className="text-xs tracking-wider text-gold">
                              Reservation Saved
                            </p>
                            <h3 className="mt-1 font-serif text-3xl text-ivory">
                              Thank you, {confirmedBooking.customerName.split(' ')[0]}.
                            </h3>
                            <p className="mt-1 text-xs text-stone">
                              Your booking is synchronized live with our host desk. Status updates appear here automatically.
                            </p>
                          </div>
                          {displayStatus && <StatusLabel status={displayStatus} />}
                        </div>

                        <div className="grid gap-4 rounded-2xl border border-gold/30 bg-charcoal/50 p-5 sm:grid-cols-2">
                          <div>
                            <span className="text-[11px] uppercase tracking-wider text-stone">
                              Reservation ID
                            </span>
                            <p className="mt-1 font-mono text-lg font-semibold text-gold tabular-nums">
                              {confirmedBooking.reservationCode}
                            </p>
                          </div>
                          <div>
                            <span className="text-[11px] uppercase tracking-wider text-stone">
                              Assigned Table
                            </span>
                            <p className="mt-1 text-sm font-medium text-ivory">
                              {displayTable} · {confirmedBooking.seatingPreference}
                            </p>
                          </div>
                          <div>
                            <span className="text-[11px] uppercase tracking-wider text-stone">
                              Date & Time
                            </span>
                            <p className="mt-1 font-mono text-sm text-ivory tabular-nums">
                              {confirmedBooking.date} · {formatTime12h(confirmedBooking.time)} IST
                            </p>
                          </div>
                          <div>
                            <span className="text-[11px] uppercase tracking-wider text-stone">
                              Party Size
                            </span>
                            <p className="mt-1 text-sm text-ivory">
                              {confirmedBooking.guests} Guests ({confirmedBooking.mealPeriod})
                            </p>
                          </div>
                        </div>

                        {notificationResult && (
                          <div className="flex items-start gap-3 rounded-2xl border border-ivory/15 bg-charcoal/30 p-3.5 text-xs text-stone">
                            <Mail size={15} className="mt-0.5 shrink-0 text-gold" />
                            <div>
                              <p className="text-ivory/90">
                                {notificationResult.email.sent
                                  ? notificationResult.email.message
                                  : 'Please save or download your Reservation Pass below for arrival at our Connaught Place host desk.'}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              downloadReservationPass({
                                code: confirmedBooking.reservationCode,
                                name: confirmedBooking.customerName,
                                date: confirmedBooking.date,
                                time: confirmedBooking.time,
                                guests: confirmedBooking.guests,
                                tableName: displayTable || confirmedBooking.tableName,
                                seating: confirmedBooking.seatingPreference,
                                status: displayStatus || confirmedBooking.status,
                              })
                            }
                            className="inline-flex items-center gap-2 rounded-2xl bg-gold px-5 py-3 text-xs font-semibold tracking-wider text-obsidian transition-colors hover:bg-ivory"
                          >
                            <Download size={14} /> Download Pass
                          </button>
                          <button
                            type="button"
                            onClick={resetBookingFlow}
                            className="ml-auto rounded-2xl border border-ivory/20 px-4 py-2.5 text-xs text-stone hover:border-gold hover:text-ivory"
                          >
                            Book Another Table
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
