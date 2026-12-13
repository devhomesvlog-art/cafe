import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_RESTAURANT_SETTINGS,
  DEFAULT_TABLES,
} from '../data/farziData';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AdminNotification,
  AdminStaffMember,
  AuditLog,
  AvailabilitySlot,
  DiningTable,
  MealPeriod,
  ModificationRequest,
  Reservation,
  ReservationLookup,
  ReservationStatus,
  RestaurantSettings,
  SeatingPreference,
  SlotLock,
} from '../types/restaurant';

export interface NotificationDeliveryResult {
  email: { attempted: boolean; sent: boolean; configured: boolean; message: string };
  whatsapp: { attempted: boolean; sent: boolean; configured: boolean; message: string };
}

export function getTodayInIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getNowMinutesInIST(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function generateReservationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = 'FRZ-';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

export async function computeLookupKey(reservationCode: string, email: string): Promise<string> {
  const normalized = `${reservationCode.trim().toUpperCase()}:${email.trim().toLowerCase()}`;
  const encoded = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOccupiedIntervals(
  startTime: string,
  settings: RestaurantSettings,
): string[] {
  const step = Math.max(15, settings.slotIntervalMinutes || 30);
  const totalMins = Math.max(30, settings.bookingDurationMinutes || 90) + Math.max(0, settings.bufferMinutes || 15);
  const startMins = timeToMinutes(startTime);
  const times: string[] = [];
  for (let offset = 0; offset < totalMins && times.length < 8; offset += step) {
    const t = startMins + offset;
    if (t < 24 * 60) {
      times.push(minutesToTime(t));
    }
  }
  return times;
}

export function buildLockId(date: string, time: string, tableId: string): string {
  return `${date}_${time.replace(':', '')}_${tableId}`;
}

export function getEffectiveHoursForDate(
  date: string,
  settings: RestaurantSettings,
): {
  isClosed: boolean;
  label?: string;
  lunchStart: string;
  lunchEnd: string;
  dinnerStart: string;
  dinnerEnd: string;
} {
  if (settings.closedDates.includes(date)) {
    return {
      isClosed: true,
      lunchStart: settings.lunchStart,
      lunchEnd: settings.lunchEnd,
      dinnerStart: settings.dinnerStart,
      dinnerEnd: settings.dinnerEnd,
    };
  }
  const special = settings.specialOpeningDays.find((d) => d.date === date);
  return {
    isClosed: false,
    label: special?.label,
    lunchStart: special?.lunchStart || settings.lunchStart,
    lunchEnd: special?.lunchEnd || settings.lunchEnd,
    dinnerStart: special?.dinnerStart || settings.dinnerStart,
    dinnerEnd: special?.dinnerEnd || settings.dinnerEnd,
  };
}

export function generateTimeSlotsForPeriod(
  date: string,
  mealPeriod: MealPeriod,
  settings: RestaurantSettings,
): string[] {
  const hours = getEffectiveHoursForDate(date, settings);
  if (hours.isClosed) return [];
  const start = timeToMinutes(mealPeriod === 'lunch' ? hours.lunchStart : hours.dinnerStart);
  const end = timeToMinutes(mealPeriod === 'lunch' ? hours.lunchEnd : hours.dinnerEnd);
  const step = Math.max(15, settings.slotIntervalMinutes || 30);
  const slots: string[] = [];
  for (let m = start; m <= end; m += step) {
    slots.push(minutesToTime(m));
  }
  return slots;
}

export function computeSlotAvailability(params: {
  date: string;
  mealPeriod: MealPeriod;
  guests: number;
  seatingPreference: SeatingPreference;
  settings: RestaurantSettings;
  tables: DiningTable[];
  slotLocks: SlotLock[];
}): AvailabilitySlot[] {
  const { date, mealPeriod, guests, seatingPreference, settings, tables, slotLocks } = params;
  const times = generateTimeSlotsForPeriod(date, mealPeriod, settings);
  const todayIST = getTodayInIST();
  const nowMinutesIST = getNowMinutesInIST();

  const activeLockIds = new Set(
    slotLocks
      .filter((l) => l.date === date && l.status === 'active')
      .map((l) => buildLockId(l.date, l.time, l.tableId)),
  );

  const enabledAreaIds = new Set(
    settings.seatingAreas.filter((a) => a.enabled).map((a) => a.id),
  );

  const matchingTables = tables
    .filter(
      (t) =>
        t.isActive &&
        enabledAreaIds.has(t.seatingArea) &&
        t.capacity >= guests &&
        t.minGuests <= guests &&
        (seatingPreference === 'any' || t.seatingArea === seatingPreference),
    )
    .sort((a, b) => a.capacity - b.capacity);

  const allDayBlocked = settings.blockedSlots.find(
    (b) => b.date === date && b.time === 'ALL',
  );

  return times.map((time) => {
    const slotMins = timeToMinutes(time);
    if (date < todayIST || (date === todayIST && slotMins <= nowMinutesIST + 30)) {
      return {
        time,
        mealPeriod,
        status: 'past',
        availableTables: [],
        totalMatchingTables: matchingTables.length,
        reason: 'Time has passed',
      };
    }

    const blocked =
      allDayBlocked ||
      settings.blockedSlots.find((b) => b.date === date && b.time === time);
    if (blocked) {
      return {
        time,
        mealPeriod,
        status: 'blocked',
        availableTables: [],
        totalMatchingTables: matchingTables.length,
        reason: blocked.reason || 'Reserved for private dining',
      };
    }

    if (matchingTables.length === 0) {
      return {
        time,
        mealPeriod,
        status: 'booked',
        availableTables: [],
        totalMatchingTables: 0,
        reason: 'No tables match party size & seating',
      };
    }

    const requiredIntervals = getOccupiedIntervals(time, settings);
    const availableTables = matchingTables.filter((table) =>
      requiredIntervals.every(
        (intervalTime) => !activeLockIds.has(buildLockId(date, intervalTime, table.id)),
      ),
    );

    if (availableTables.length === 0) {
      return {
        time,
        mealPeriod,
        status: 'booked',
        availableTables: [],
        totalMatchingTables: matchingTables.length,
        reason: 'All matching tables reserved',
      };
    }

    return {
      time,
      mealPeriod,
      status: availableTables.length <= 2 ? 'limited' : 'available',
      availableTables,
      totalMatchingTables: matchingTables.length,
    };
  });
}

export async function fetchRestaurantSettings(): Promise<RestaurantSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'restaurant'));
    if (snap.exists()) {
      return snap.data() as RestaurantSettings;
    }
    return DEFAULT_RESTAURANT_SETTINGS;
  } catch {
    return DEFAULT_RESTAURANT_SETTINGS;
  }
}

export function subscribeSettings(
  cb: (settings: RestaurantSettings) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'restaurant'),
    (snap) => {
      if (snap.exists()) {
        cb(snap.data() as RestaurantSettings);
      } else {
        cb(DEFAULT_RESTAURANT_SETTINGS);
      }
    },
    (error) => {
      console.warn('Settings subscription fallback to defaults:', error);
      cb(DEFAULT_RESTAURANT_SETTINGS);
    },
  );
}

export function subscribeTables(cb: (tables: DiningTable[]) => void): Unsubscribe {
  const q = query(collection(db, 'tables'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        cb(DEFAULT_TABLES);
      } else {
        const list = snap.docs.map((d) => d.data() as DiningTable);
        list.sort((a, b) => a.id.localeCompare(b.id));
        cb(list);
      }
    },
    (error) => {
      console.warn('Tables subscription fallback to defaults:', error);
      cb(DEFAULT_TABLES);
    },
  );
}

export function subscribeSlotLocksByDate(
  date: string,
  cb: (locks: SlotLock[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'slotLocks'),
    where('date', '==', date),
    limit(400),
  );
  return onSnapshot(
    q,
    (snap) => {
      const locks = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SlotLock, 'id'>) }));
      cb(locks);
    },
    (error) => {
      console.warn('Slot locks subscription warning:', error);
      cb([]);
    },
  );
}

export async function dispatchNotification(payload: {
  event:
    | 'reservation_received'
    | 'reservation_confirmed'
    | 'reservation_rejected'
    | 'reservation_cancelled'
    | 'reservation_updated'
    | 'admin_new_reservation';
  reservationCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  date: string;
  time: string;
  guests: number;
  tableName?: string;
  seatingPreference?: string;
  status: string;
  notes?: string;
}): Promise<NotificationDeliveryResult | null> {
  try {
    const res = await fetch('/api/notifications/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.results as NotificationDeliveryResult;
  } catch {
    return null;
  }
}

export interface CreateReservationInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  date: string;
  time: string;
  mealPeriod: MealPeriod;
  guests: number;
  seatingPreference: SeatingPreference;
  occasion?: string;
  specialRequests?: string;
  dietaryNotes?: string;
}

export async function createReservationAtomic(
  input: CreateReservationInput,
): Promise<{
  reservation: Reservation;
  notificationResult: NotificationDeliveryResult | null;
}> {
  const reservationId = generateSafeId('res');
  const reservationCode = generateReservationCode();
  const cleanEmail = input.customerEmail.trim();
  const cleanName = input.customerName.trim().slice(0, 100);
  const cleanPhone = input.customerPhone.trim().slice(0, 24);
  const lookupKey = await computeLookupKey(reservationCode, cleanEmail);

  // Preload tables (or fallback defaults) so transaction reads exact lock doc refs
  let tables: DiningTable[] = DEFAULT_TABLES;
  try {
    const tablesSnap = await getDocs(query(collection(db, 'tables'), limit(100)));
    if (!tablesSnap.empty) {
      tables = tablesSnap.docs.map((d) => d.data() as DiningTable);
    }
  } catch {
    tables = DEFAULT_TABLES;
  }

  let createdReservation: Reservation | null = null;

  try {
    await runTransaction(db, async (tx) => {
      const settingsSnap = await tx.get(doc(db, 'settings', 'restaurant'));
      const settings = settingsSnap.exists()
        ? (settingsSnap.data() as RestaurantSettings)
        : DEFAULT_RESTAURANT_SETTINGS;

      const todayIST = getTodayInIST();
      const maxDateIST = addDaysToDateStr(todayIST, settings.advanceBookingDays);
      const nowMinsIST = getNowMinutesInIST();
      const reqMins = timeToMinutes(input.time);

      if (input.date < todayIST) {
        throw new Error('Selected reservation date is in the past.');
      }
      if (input.date > maxDateIST) {
        throw new Error(`Reservations can only be booked up to ${settings.advanceBookingDays} days in advance.`);
      }
      if (input.date === todayIST && reqMins <= nowMinsIST + 30) {
        throw new Error('Selected time slot has already passed or is less than 30 minutes away.');
      }
      if (settings.closedDates.includes(input.date)) {
        throw new Error('Farzi Café is closed on the selected date.');
      }
      if (input.guests < 1 || input.guests > settings.maxGuestsPerBooking) {
        throw new Error(`Party size must be between 1 and ${settings.maxGuestsPerBooking} guests.`);
      }

      const isBlocked = settings.blockedSlots.some(
        (b) => b.date === input.date && (b.time === 'ALL' || b.time === input.time),
      );
      if (isBlocked) {
        throw new Error('This time slot has been blocked by the restaurant.');
      }

      const enabledAreaIds = new Set(
        settings.seatingAreas.filter((a) => a.enabled).map((a) => a.id),
      );

      const candidateTables = tables
        .filter(
          (t) =>
            t.isActive &&
            enabledAreaIds.has(t.seatingArea) &&
            t.capacity >= input.guests &&
            t.minGuests <= input.guests &&
            (input.seatingPreference === 'any' || t.seatingArea === input.seatingPreference),
        )
        .sort((a, b) => a.capacity - b.capacity);

      if (candidateTables.length === 0) {
        throw new Error('No active tables match your guest count and seating preference.');
      }

      const intervals = getOccupiedIntervals(input.time, settings);

      // Read all candidate lock documents in the transaction read phase
      const candidatesWithLocks = await Promise.all(
        candidateTables.slice(0, 8).map(async (table) => {
          const lockIds = intervals.map((t) => buildLockId(input.date, t, table.id));
          const lockSnaps = await Promise.all(
            lockIds.map((id) => tx.get(doc(db, 'slotLocks', id))),
          );
          const isFree = lockSnaps.every((s) => !s.exists());
          return { table, lockIds, isFree };
        }),
      );

      const chosen = candidatesWithLocks.find((c) => c.isFree);
      if (!chosen) {
        throw new Error('All matching tables for this time slot were just reserved. Please choose another time.');
      }

      const initialStatus: ReservationStatus =
        settingsSnap.exists() && settings.autoConfirm ? 'confirmed' : 'pending';

      const reservationDoc: Record<string, unknown> = {
        reservationCode,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: cleanEmail,
        date: input.date,
        time: input.time,
        mealPeriod: input.mealPeriod,
        guests: input.guests,
        tableId: chosen.table.id,
        tableName: chosen.table.name,
        seatingPreference: input.seatingPreference,
        status: initialStatus,
        arrived: false,
        adminNotes: '',
        lookupKey,
        slotLockIds: chosen.lockIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.occasion?.trim()) {
        reservationDoc.occasion = input.occasion.trim().slice(0, 64);
      }
      if (input.specialRequests?.trim()) {
        reservationDoc.specialRequests = input.specialRequests.trim().slice(0, 500);
      }
      if (input.dietaryNotes?.trim()) {
        reservationDoc.dietaryNotes = input.dietaryNotes.trim().slice(0, 300);
      }

      const firstName = cleanName.split(/\s+/)[0] || cleanName;
      const lookupDoc: Record<string, unknown> = {
        reservationId,
        reservationCode,
        customerFirstName: firstName.slice(0, 60),
        date: input.date,
        time: input.time,
        mealPeriod: input.mealPeriod,
        guests: input.guests,
        tableId: chosen.table.id,
        tableName: chosen.table.name,
        seatingPreference: input.seatingPreference,
        status: initialStatus,
        slotLockIds: chosen.lockIds,
        updatedAt: serverTimestamp(),
      };
      if (input.occasion?.trim()) {
        lookupDoc.occasion = input.occasion.trim().slice(0, 64);
      }
      if (input.specialRequests?.trim()) {
        lookupDoc.specialRequests = input.specialRequests.trim().slice(0, 500);
      }

      // Write atomic slotLocks
      chosen.lockIds.forEach((lockId, idx) => {
        tx.set(doc(db, 'slotLocks', lockId), {
          date: input.date,
          time: intervals[idx],
          tableId: chosen.table.id,
          reservationId,
          status: 'active',
          createdAt: serverTimestamp(),
        });
      });

      tx.set(doc(db, 'reservations', reservationId), reservationDoc);
      tx.set(doc(db, 'reservationLookups', lookupKey), lookupDoc);

      const notifId = generateSafeId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        type: initialStatus === 'pending' ? 'pending_review' : 'new_reservation',
        reservationId,
        reservationCode,
        title:
          initialStatus === 'pending'
            ? `Pending Request · ${reservationCode}`
            : `New Confirmed Booking · ${reservationCode}`,
        message: `${cleanName} · ${input.guests} guests on ${input.date} at ${formatTime12h(input.time)} (${chosen.table.name})`,
        read: false,
        createdAt: serverTimestamp(),
      });

      createdReservation = {
        id: reservationId,
        ...(reservationDoc as Omit<Reservation, 'id'>),
      };
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `reservations/${reservationId}`);
  }

  if (!createdReservation) {
    throw new Error('Reservation failed to save.');
  }

  const resObj = createdReservation as Reservation;
  const notificationResult = await dispatchNotification({
    event: resObj.status === 'confirmed' ? 'reservation_confirmed' : 'reservation_received',
    reservationCode: resObj.reservationCode,
    customerName: resObj.customerName,
    customerEmail: resObj.customerEmail,
    customerPhone: resObj.customerPhone,
    date: resObj.date,
    time: resObj.time,
    guests: resObj.guests,
    tableName: resObj.tableName,
    seatingPreference: resObj.seatingPreference,
    status: resObj.status,
    notes: resObj.specialRequests,
  });

  // Also alert admin email if configured
  void dispatchNotification({
    event: 'admin_new_reservation',
    reservationCode: resObj.reservationCode,
    customerName: resObj.customerName,
    customerEmail: resObj.customerEmail,
    customerPhone: resObj.customerPhone,
    date: resObj.date,
    time: resObj.time,
    guests: resObj.guests,
    tableName: resObj.tableName,
    seatingPreference: resObj.seatingPreference,
    status: resObj.status,
    notes: resObj.specialRequests,
  });

  return { reservation: resObj, notificationResult };
}

export async function lookupReservation(
  code: string,
  email: string,
): Promise<{ lookupKey: string; record: ReservationLookup | null }> {
  const lookupKey = await computeLookupKey(code, email);
  try {
    const snap = await getDoc(doc(db, 'reservationLookups', lookupKey));
    if (!snap.exists()) {
      return { lookupKey, record: null };
    }
    return { lookupKey, record: snap.data() as ReservationLookup };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `reservationLookups/${lookupKey}`);
  }
}

export function subscribeLookup(
  lookupKey: string,
  cb: (record: ReservationLookup | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'reservationLookups', lookupKey),
    (snap) => {
      cb(snap.exists() ? (snap.data() as ReservationLookup) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `reservationLookups/${lookupKey}`);
    },
  );
}

export async function cancelReservationByCustomer(
  lookupKey: string,
  record: ReservationLookup,
  customerEmail?: string,
): Promise<void> {
  if (!['pending', 'confirmed'].includes(record.status)) {
    throw new Error('This reservation can no longer be cancelled online.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reservationLookups', lookupKey), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reservations', record.reservationId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    for (const lockId of record.slotLockIds) {
      batch.delete(doc(db, 'slotLocks', lockId));
    }
    batch.set(doc(db, 'notifications', generateSafeId('notif')), {
      type: 'cancelled',
      reservationId: record.reservationId,
      reservationCode: record.reservationCode,
      title: `Guest Cancelled · ${record.reservationCode}`,
      message: `${record.customerFirstName} cancelled ${record.guests} guests on ${record.date} at ${formatTime12h(record.time)}.`,
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    if (customerEmail) {
      void dispatchNotification({
        event: 'reservation_cancelled',
        reservationCode: record.reservationCode,
        customerName: record.customerFirstName,
        customerEmail,
        date: record.date,
        time: record.time,
        guests: record.guests,
        tableName: record.tableName,
        seatingPreference: record.seatingPreference,
        status: 'cancelled',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${record.reservationId}`);
  }
}

export async function submitModificationRequest(params: {
  lookupKey: string;
  record: ReservationLookup;
  requestedDate: string;
  requestedTime: string;
  requestedGuests: number;
  notes: string;
}): Promise<void> {
  const reqId = generateSafeId('mod');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'modificationRequests', reqId), {
      reservationId: params.record.reservationId,
      reservationCode: params.record.reservationCode,
      lookupKey: params.lookupKey,
      requestedDate: params.requestedDate,
      requestedTime: params.requestedTime,
      requestedGuests: params.requestedGuests,
      notes: params.notes.trim().slice(0, 400) || 'Guest requested change',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', generateSafeId('notif')), {
      type: 'modified',
      reservationId: params.record.reservationId,
      reservationCode: params.record.reservationCode,
      title: `Change Request · ${params.record.reservationCode}`,
      message: `${params.record.customerFirstName} requested ${params.requestedDate} at ${formatTime12h(params.requestedTime)} for ${params.requestedGuests} guests.`,
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `modificationRequests/${reqId}`);
  }
}

// --- Admin Subscriptions & Operations ---

export function subscribeAllReservations(cb: (list: Reservation[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'reservations'),
    orderBy('createdAt', 'desc'),
    limit(400),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) }));
      cb(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    },
  );
}

export function subscribeNotifications(cb: (list: AdminNotification[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminNotification, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    },
  );
}

export function subscribeModificationRequests(cb: (list: ModificationRequest[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'modificationRequests'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ModificationRequest, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'modificationRequests');
    },
  );
}

export function subscribeAuditLogs(cb: (list: AuditLog[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'auditLogs'),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'auditLogs');
    },
  );
}

export function subscribeStaffAdmins(cb: (list: AdminStaffMember[]) => void): Unsubscribe {
  const q = query(collection(db, 'adminEmails'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => d.data() as AdminStaffMember));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'adminEmails');
    },
  );
}

export async function adminSeedDefaultsIfNeeded(actorEmail: string): Promise<void> {
  try {
    const settingsRef = doc(db, 'settings', 'restaurant');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_RESTAURANT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    const tablesSnap = await getDocs(query(collection(db, 'tables'), limit(1)));
    if (tablesSnap.empty) {
      const batch = writeBatch(db);
      for (const tbl of DEFAULT_TABLES) {
        batch.set(doc(db, 'tables', tbl.id), {
          ...tbl,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (actorEmail) {
      const staffRef = doc(db, 'adminEmails', actorEmail);
      const staffSnap = await getDoc(staffRef);
      if (!staffSnap.exists()) {
        await setDoc(staffRef, {
          email: actorEmail,
          role: 'owner',
          addedBy: actorEmail,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    console.warn('Default seeding skipped or partial:', error);
  }
}

export async function adminUpdateReservationStatus(params: {
  reservation: Reservation;
  status: ReservationStatus;
  arrived?: boolean;
  actorEmail: string;
}): Promise<NotificationDeliveryResult | null> {
  const { reservation, status, arrived, actorEmail } = params;
  const shouldReleaseLocks = ['rejected', 'cancelled', 'no_show', 'completed'].includes(status);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reservations', reservation.id), {
      status,
      arrived: arrived !== undefined ? arrived : reservation.arrived,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reservationLookups', reservation.lookupKey), {
      status,
      updatedAt: serverTimestamp(),
    });

    if (shouldReleaseLocks) {
      for (const lockId of reservation.slotLockIds) {
        batch.delete(doc(db, 'slotLocks', lockId));
      }
    }

    batch.set(doc(db, 'auditLogs', generateSafeId('log')), {
      action: `status_${status}`,
      reservationId: reservation.id,
      reservationCode: reservation.reservationCode,
      actorEmail,
      details: `Changed status from ${reservation.status} to ${status}${arrived !== undefined ? ` (arrived=${arrived})` : ''}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    if (status === 'confirmed' || status === 'rejected' || status === 'cancelled') {
      const eventMap: Record<'confirmed' | 'rejected' | 'cancelled', 'reservation_confirmed' | 'reservation_rejected' | 'reservation_cancelled'> = {
        confirmed: 'reservation_confirmed',
        rejected: 'reservation_rejected',
        cancelled: 'reservation_cancelled',
      };
      return await dispatchNotification({
        event: eventMap[status],
        reservationCode: reservation.reservationCode,
        customerName: reservation.customerName,
        customerEmail: reservation.customerEmail,
        customerPhone: reservation.customerPhone,
        date: reservation.date,
        time: reservation.time,
        guests: reservation.guests,
        tableName: reservation.tableName,
        seatingPreference: reservation.seatingPreference,
        status,
      });
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservation.id}`);
  }
}

export async function adminUpdateReservationDetails(params: {
  reservation: Reservation;
  updates: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    date: string;
    time: string;
    mealPeriod: MealPeriod;
    guests: number;
    tableId: string;
    tableName: string;
    seatingPreference: SeatingPreference;
    specialRequests: string;
    dietaryNotes: string;
    adminNotes: string;
  };
  settings: RestaurantSettings;
  actorEmail: string;
}): Promise<NotificationDeliveryResult | null> {
  const { reservation, updates, settings, actorEmail } = params;
  const scheduleOrTableChanged =
    updates.date !== reservation.date ||
    updates.time !== reservation.time ||
    updates.tableId !== reservation.tableId;

  const isOccupiedStatus = ['pending', 'confirmed'].includes(reservation.status);

  try {
    await runTransaction(db, async (tx) => {
      const newIntervals = getOccupiedIntervals(updates.time, settings);
      const newLockIds = newIntervals.map((t) => buildLockId(updates.date, t, updates.tableId));

      if (scheduleOrTableChanged && isOccupiedStatus) {
        const oldLockSet = new Set(reservation.slotLockIds);
        const locksToCheck = newLockIds.filter((id) => !oldLockSet.has(id));
        const lockSnaps = await Promise.all(
          locksToCheck.map((id) => tx.get(doc(db, 'slotLocks', id))),
        );
        const conflict = lockSnaps.find((s) => s.exists());
        if (conflict) {
          throw new Error(`Table ${updates.tableName} is already reserved at ${formatTime12h(updates.time)} on ${updates.date}.`);
        }

        // Release old locks
        for (const oldId of reservation.slotLockIds) {
          tx.delete(doc(db, 'slotLocks', oldId));
        }

        // Create new locks
        newLockIds.forEach((lockId, idx) => {
          tx.set(doc(db, 'slotLocks', lockId), {
            date: updates.date,
            time: newIntervals[idx],
            tableId: updates.tableId,
            reservationId: reservation.id,
            status: 'active',
            createdAt: serverTimestamp(),
          });
        });
      }

      const finalLockIds = scheduleOrTableChanged && isOccupiedStatus ? newLockIds : reservation.slotLockIds;
      const firstName = updates.customerName.trim().split(/\s+/)[0] || updates.customerName.trim();

      tx.update(doc(db, 'reservations', reservation.id), {
        customerName: updates.customerName.trim().slice(0, 100),
        customerPhone: updates.customerPhone.trim().slice(0, 24),
        customerEmail: updates.customerEmail.trim().slice(0, 120),
        date: updates.date,
        time: updates.time,
        mealPeriod: updates.mealPeriod,
        guests: updates.guests,
        tableId: updates.tableId,
        tableName: updates.tableName,
        seatingPreference: updates.seatingPreference,
        specialRequests: updates.specialRequests.trim().slice(0, 500),
        dietaryNotes: updates.dietaryNotes.trim().slice(0, 300),
        adminNotes: updates.adminNotes.trim().slice(0, 500),
        slotLockIds: finalLockIds,
        updatedAt: serverTimestamp(),
      });

      tx.update(doc(db, 'reservationLookups', reservation.lookupKey), {
        customerFirstName: firstName.slice(0, 60),
        date: updates.date,
        time: updates.time,
        mealPeriod: updates.mealPeriod,
        guests: updates.guests,
        tableId: updates.tableId,
        tableName: updates.tableName,
        seatingPreference: updates.seatingPreference,
        specialRequests: updates.specialRequests.trim().slice(0, 500),
        slotLockIds: finalLockIds,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'auditLogs', generateSafeId('log')), {
        action: 'edit_reservation',
        reservationId: reservation.id,
        reservationCode: reservation.reservationCode,
        actorEmail,
        details: `Updated details (${updates.date} ${updates.time}, ${updates.guests} guests, ${updates.tableName})`,
        createdAt: serverTimestamp(),
      });
    });

    if (scheduleOrTableChanged) {
      return await dispatchNotification({
        event: 'reservation_updated',
        reservationCode: reservation.reservationCode,
        customerName: updates.customerName,
        customerEmail: updates.customerEmail,
        customerPhone: updates.customerPhone,
        date: updates.date,
        time: updates.time,
        guests: updates.guests,
        tableName: updates.tableName,
        seatingPreference: updates.seatingPreference,
        status: reservation.status,
        notes: updates.specialRequests,
      });
    }
    return null;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservation.id}`);
  }
}

export async function adminDeleteReservationWithAudit(
  reservation: Reservation,
  actorEmail: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const lockId of reservation.slotLockIds) {
      batch.delete(doc(db, 'slotLocks', lockId));
    }
    batch.delete(doc(db, 'reservationLookups', reservation.lookupKey));
    batch.delete(doc(db, 'reservations', reservation.id));
    batch.set(doc(db, 'auditLogs', generateSafeId('log')), {
      action: 'delete_reservation',
      reservationId: reservation.id,
      reservationCode: reservation.reservationCode,
      actorEmail,
      details: `Deleted reservation for ${reservation.customerName} (${reservation.date} ${reservation.time})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reservations/${reservation.id}`);
  }
}

export async function adminSaveTable(table: DiningTable): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      id: table.id,
      name: table.name.trim().slice(0, 64),
      capacity: table.capacity,
      minGuests: Math.min(table.minGuests, table.capacity),
      seatingArea: table.seatingArea,
      isActive: table.isActive,
      updatedAt: serverTimestamp(),
    };
    if (table.notes?.trim()) {
      payload.notes = table.notes.trim().slice(0, 240);
    }
    await setDoc(doc(db, 'tables', table.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tables/${table.id}`);
  }
}

export async function adminDeleteTable(tableId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'tables', tableId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tables/${tableId}`);
  }
}

export async function adminSaveSettings(settings: RestaurantSettings): Promise<void> {
  try {
    const payload = {
      restaurantName: settings.restaurantName.trim().slice(0, 120),
      timezone: settings.timezone.trim().slice(0, 64) || 'Asia/Kolkata',
      phone: (settings.phone || '').trim().slice(0, 32),
      email: (settings.email || '').trim().slice(0, 120),
      lunchStart: settings.lunchStart,
      lunchEnd: settings.lunchEnd,
      dinnerStart: settings.dinnerStart,
      dinnerEnd: settings.dinnerEnd,
      slotIntervalMinutes: Math.round(settings.slotIntervalMinutes),
      bookingDurationMinutes: Math.round(settings.bookingDurationMinutes),
      bufferMinutes: Math.round(settings.bufferMinutes),
      maxGuestsPerBooking: Math.round(settings.maxGuestsPerBooking),
      advanceBookingDays: Math.round(settings.advanceBookingDays),
      autoConfirm: Boolean(settings.autoConfirm),
      closedDates: settings.closedDates.slice(0, 200),
      blockedSlots: settings.blockedSlots.slice(0, 300),
      specialOpeningDays: settings.specialOpeningDays.slice(0, 100),
      seatingAreas: settings.seatingAreas.slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'settings', 'restaurant'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/restaurant');
  }
}

export async function adminMarkNotificationRead(notificationId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'notifications', notificationId), { read: true });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function adminMarkAllNotificationsRead(notifications: AdminNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function adminResolveModificationRequest(reqId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'modificationRequests', reqId), { status: 'resolved' });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `modificationRequests/${reqId}`);
  }
}

export async function adminAddStaffEmail(
  email: string,
  role: 'owner' | 'manager' | 'host',
  addedBy: string,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    await setDoc(doc(db, 'adminEmails', cleanEmail), {
      email: cleanEmail,
      role,
      addedBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminEmails/${cleanEmail}`);
  }
}

export async function adminRemoveStaffEmail(email: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'adminEmails', email));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminEmails/${email}`);
  }
}

export function exportReservationsCsv(reservations: Reservation[]): void {
  const headers = [
    'Reservation ID',
    'Status',
    'Guest Name',
    'Phone',
    'Email',
    'Date',
    'Time (IST)',
    'Meal Period',
    'Guests',
    'Table',
    'Seating',
    'Occasion',
    'Dietary Notes',
    'Special Requests',
    'Arrived',
    'Admin Notes',
  ];
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const rows = reservations.map((r) =>
    [
      r.reservationCode,
      r.status,
      r.customerName,
      r.customerPhone,
      r.customerEmail,
      r.date,
      r.time,
      r.mealPeriod,
      r.guests,
      r.tableName,
      r.seatingPreference,
      r.occasion || '',
      r.dietaryNotes || '',
      r.specialRequests || '',
      r.arrived ? 'Yes' : 'No',
      r.adminNotes || '',
    ]
      .map(escapeCsv)
      .join(','),
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `farzi-cafe-reservations-${getTodayInIST()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
