export type SeatingArea = 'indoor' | 'outdoor' | 'private';
export type SeatingPreference = SeatingArea | 'any';
export type MealPeriod = 'lunch' | 'dinner';

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed'
  | 'no_show';

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or 'ALL'
  reason?: string;
}

export interface SpecialOpeningDay {
  date: string; // YYYY-MM-DD
  label: string;
  lunchStart?: string;
  lunchEnd?: string;
  dinnerStart?: string;
  dinnerEnd?: string;
}

export interface SeatingAreaConfig {
  id: SeatingArea;
  label: string;
  description: string;
  enabled: boolean;
}

export interface RestaurantSettings {
  restaurantName: string;
  timezone: string;
  phone?: string;
  email?: string;
  lunchStart: string;
  lunchEnd: string;
  dinnerStart: string;
  dinnerEnd: string;
  slotIntervalMinutes: number;
  bookingDurationMinutes: number;
  bufferMinutes: number;
  maxGuestsPerBooking: number;
  advanceBookingDays: number;
  autoConfirm: boolean;
  closedDates: string[];
  blockedSlots: BlockedSlot[];
  specialOpeningDays: SpecialOpeningDay[];
  seatingAreas: SeatingAreaConfig[];
  updatedAt?: unknown;
}

export interface DiningTable {
  id: string;
  name: string;
  capacity: number;
  minGuests: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  notes?: string;
  updatedAt?: unknown;
}

export interface SlotLock {
  id: string;
  date: string;
  time: string;
  tableId: string;
  reservationId: string;
  status: 'active' | 'released';
  createdAt?: unknown;
}

export interface Reservation {
  id: string;
  reservationCode: string;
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
  occasion?: string;
  specialRequests?: string;
  dietaryNotes?: string;
  status: ReservationStatus;
  arrived: boolean;
  adminNotes: string;
  lookupKey: string;
  slotLockIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReservationLookup {
  reservationId: string;
  reservationCode: string;
  customerFirstName: string;
  date: string;
  time: string;
  mealPeriod: MealPeriod;
  guests: number;
  tableId: string;
  tableName: string;
  seatingPreference: SeatingPreference;
  occasion?: string;
  specialRequests?: string;
  status: ReservationStatus;
  slotLockIds: string[];
  updatedAt?: unknown;
}

export interface AdminNotification {
  id: string;
  type: 'new_reservation' | 'cancelled' | 'modified' | 'pending_review';
  reservationId: string;
  reservationCode: string;
  title: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export interface ModificationRequest {
  id: string;
  reservationId: string;
  reservationCode: string;
  lookupKey: string;
  requestedDate: string;
  requestedTime: string;
  requestedGuests: number;
  notes: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  action: string;
  reservationId: string;
  reservationCode?: string;
  actorEmail: string;
  details: string;
  createdAt?: unknown;
}

export interface AdminStaffMember {
  email: string;
  role: 'owner' | 'manager' | 'host';
  addedBy?: string;
  createdAt?: unknown;
}

export interface AvailabilitySlot {
  time: string;
  mealPeriod: MealPeriod;
  status: 'available' | 'limited' | 'booked' | 'blocked' | 'past';
  availableTables: DiningTable[];
  totalMatchingTables: number;
  reason?: string;
}

export type DietaryType = 'veg' | 'non-veg' | 'unspecified';

export interface MenuItem {
  id: string;
  name: string;
  price: number | [number, number];
  currency: 'INR';
  category: string;
  dietary: DietaryType;
  featured?: boolean;
  popular?: boolean;
  description?: string;
  priceSource?: string;
  verify?: string;
}

export interface MenuCategory {
  id: string;
  label: string;
  suppliedAs: string;
}
