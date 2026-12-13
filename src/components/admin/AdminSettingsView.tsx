import React, { useEffect, useState } from 'react';
import { Plus, Save, Shield, Trash2 } from 'lucide-react';
import {
  adminAddStaffEmail,
  adminRemoveStaffEmail,
  adminSaveSettings,
  generateSafeId,
} from '../../services/reservationService';
import type {
  AdminStaffMember,
  RestaurantSettings,
} from '../../types/restaurant';

interface Props {
  settings: RestaurantSettings;
  staffList: AdminStaffMember[];
  actorEmail: string;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

interface IntegrationStatus {
  email: { configured: boolean; host: string | null; adminAlertsConfigured: boolean; missingVars: string[] };
  whatsapp: { configured: boolean; missingVars: string[] };
}

export function AdminSettingsView({
  settings,
  staffList,
  actorEmail,
  onToast,
}: Props) {
  const [draft, setDraft] = useState<RestaurantSettings>(settings);
  const [saving, setSaving] = useState(false);

  // Closure / Blocked slot / Special opening inputs
  const [newClosedDate, setNewClosedDate] = useState('');
  const [blockDate, setBlockDate] = useState('');
  const [blockTime, setBlockTime] = useState('ALL');
  const [blockReason, setBlockReason] = useState('');
  const [specialDate, setSpecialDate] = useState('');
  const [specialLabel, setSpecialLabel] = useState('');
  const [specialDinnerEnd, setSpecialDinnerEnd] = useState('23:30');

  // Staff RBAC input
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'manager' | 'host' | 'owner'>('manager');

  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    fetch('/api/notifications/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setIntegrations(data);
      })
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveSettings(draft);
      onToast('Restaurant settings saved and synchronized with booking engine.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addClosedDate = () => {
    if (!newClosedDate || draft.closedDates.includes(newClosedDate)) return;
    setDraft({ ...draft, closedDates: [...draft.closedDates, newClosedDate].sort() });
    setNewClosedDate('');
  };

  const addBlockedSlot = () => {
    if (!blockDate) return;
    setDraft({
      ...draft,
      blockedSlots: [
        ...draft.blockedSlots,
        {
          id: generateSafeId('blk'),
          date: blockDate,
          time: blockTime || 'ALL',
          reason: blockReason.trim() || 'Blocked by management',
        },
      ],
    });
    setBlockDate('');
    setBlockReason('');
  };

  const addSpecialDay = () => {
    if (!specialDate || !specialLabel.trim()) return;
    setDraft({
      ...draft,
      specialOpeningDays: [
        ...draft.specialOpeningDays.filter((s) => s.date !== specialDate),
        {
          date: specialDate,
          label: specialLabel.trim(),
          dinnerEnd: specialDinnerEnd,
        },
      ],
    });
    setSpecialDate('');
    setSpecialLabel('');
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staffEmail.trim())) {
      onToast('Enter a valid Google email address.', 'error');
      return;
    }
    try {
      await adminAddStaffEmail(staffEmail, staffRole, actorEmail);
      onToast(`Authorized ${staffEmail.trim()} as ${staffRole}.`);
      setStaffEmail('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add staff member.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-slate-900 p-5">
          <div>
            <h2 className="text-base font-semibold text-white">
              Service Hours & Booking Policy
            </h2>
            <p className="text-xs text-slate-400">
              Changes immediately update customer-facing availability across all dates.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Operating Hours */}
          <div className="space-y-4 border border-slate-800 bg-slate-900 p-5">
            <h3 className="text-sm font-semibold text-white">Lunch & Dinner Hours (IST)</h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <label className="block">
                <span className="text-slate-400">Lunch Start</span>
                <input
                  type="time"
                  value={draft.lunchStart}
                  onChange={(e) => setDraft({ ...draft, lunchStart: e.target.value })}
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Lunch End</span>
                <input
                  type="time"
                  value={draft.lunchEnd}
                  onChange={(e) => setDraft({ ...draft, lunchEnd: e.target.value })}
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Dinner Start</span>
                <input
                  type="time"
                  value={draft.dinnerStart}
                  onChange={(e) => setDraft({ ...draft, dinnerStart: e.target.value })}
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white [color-scheme:dark]"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Dinner End</span>
                <input
                  type="time"
                  value={draft.dinnerEnd}
                  onChange={(e) => setDraft({ ...draft, dinnerEnd: e.target.value })}
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white [color-scheme:dark]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 text-xs">
              <label className="block">
                <span className="text-slate-400">Slot Interval (mins)</span>
                <select
                  value={draft.slotIntervalMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, slotIntervalMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                >
                  {[15, 30, 45, 60].map((v) => (
                    <option key={v} value={v}>
                      {v} minutes
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-slate-400">Table Duration (mins)</span>
                <input
                  type="number"
                  min={30}
                  max={240}
                  step={15}
                  value={draft.bookingDurationMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, bookingDurationMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Turnover Buffer (mins)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={5}
                  value={draft.bufferMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, bufferMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Max Guests / Booking</span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={draft.maxGuestsPerBooking}
                  onChange={(e) =>
                    setDraft({ ...draft, maxGuestsPerBooking: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Advance Booking Limit (days)</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={draft.advanceBookingDays}
                  onChange={(e) =>
                    setDraft({ ...draft, advanceBookingDays: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="flex items-center gap-2.5 pt-5 text-slate-200">
                <input
                  type="checkbox"
                  checked={draft.autoConfirm}
                  onChange={(e) =>
                    setDraft({ ...draft, autoConfirm: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
                <span>Auto-confirm bookings</span>
              </label>
            </div>
          </div>

          {/* Seating Areas */}
          <div className="space-y-4 border border-slate-800 bg-slate-900 p-5">
            <h3 className="text-sm font-semibold text-white">Seating Areas</h3>
            <div className="space-y-3">
              {draft.seatingAreas.map((area, idx) => (
                <div
                  key={area.id}
                  className="flex items-start justify-between gap-4 border border-slate-800 bg-slate-950/60 p-3.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">{area.label}</p>
                    <p className="mt-0.5 text-slate-400">{area.description}</p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 shrink-0">
                    <input
                      type="checkbox"
                      checked={area.enabled}
                      onChange={(e) => {
                        const updated = [...draft.seatingAreas];
                        updated[idx] = { ...area, enabled: e.target.checked };
                        setDraft({ ...draft, seatingAreas: updated });
                      }}
                      className="h-4 w-4 accent-amber-500"
                    />
                    <span className="text-slate-300">
                      {area.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Closed Dates */}
          <div className="space-y-4 border border-slate-800 bg-slate-900 p-5 text-xs">
            <h3 className="text-sm font-semibold text-white">Closed Dates</h3>
            <div className="flex gap-2">
              <input
                type="date"
                value={newClosedDate}
                onChange={(e) => setNewClosedDate(e.target.value)}
                className="flex-1 border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-white [color-scheme:dark]"
              />
              <button
                type="button"
                onClick={addClosedDate}
                className="border border-slate-700 bg-slate-800 px-3 py-2 text-white hover:bg-slate-700"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {draft.closedDates.length === 0 && (
                <span className="text-slate-500">No closed dates configured.</span>
              )}
              {draft.closedDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-2 border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-rose-200"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        closedDates: draft.closedDates.filter((x) => x !== d),
                      })
                    }
                    className="text-rose-400 hover:text-white"
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
            </div>

            <h3 className="border-t border-slate-800 pt-4 text-sm font-semibold text-white">
              Special Opening Days
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={specialDate}
                onChange={(e) => setSpecialDate(e.target.value)}
                className="border border-slate-800 bg-slate-950 px-2.5 py-2 font-mono text-white [color-scheme:dark]"
              />
              <input
                type="text"
                placeholder="Event label"
                value={specialLabel}
                onChange={(e) => setSpecialLabel(e.target.value)}
                className="border border-slate-800 bg-slate-950 px-2.5 py-2 text-white"
              />
              <div className="flex gap-1">
                <input
                  type="time"
                  value={specialDinnerEnd}
                  onChange={(e) => setSpecialDinnerEnd(e.target.value)}
                  className="flex-1 border border-slate-800 bg-slate-950 px-2 py-2 font-mono text-white [color-scheme:dark]"
                />
                <button
                  type="button"
                  onClick={addSpecialDay}
                  className="border border-slate-700 bg-slate-800 px-2.5 text-white"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              {draft.specialOpeningDays.map((s) => (
                <div
                  key={s.date}
                  className="flex items-center justify-between border border-slate-800 bg-slate-950/60 px-3 py-2"
                >
                  <span>
                    <strong className="font-mono text-amber-400">{s.date}</strong> · {s.label} (Dinner until {s.dinnerEnd})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        specialOpeningDays: draft.specialOpeningDays.filter(
                          (x) => x.date !== s.date,
                        ),
                      })
                    }
                    className="text-rose-400"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Blocked Time Slots */}
          <div className="space-y-4 border border-slate-800 bg-slate-900 p-5 text-xs">
            <h3 className="text-sm font-semibold text-white">Blocked Date & Time Slots</h3>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="border border-slate-800 bg-slate-950 px-2.5 py-2 font-mono text-white [color-scheme:dark]"
              />
              <input
                type="text"
                value={blockTime}
                onChange={(e) => setBlockTime(e.target.value)}
                placeholder="HH:mm or ALL"
                className="border border-slate-800 bg-slate-950 px-2.5 py-2 font-mono text-white"
              />
              <div className="flex gap-1">
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Reason"
                  className="flex-1 border border-slate-800 bg-slate-950 px-2.5 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={addBlockedSlot}
                  className="border border-slate-700 bg-slate-800 px-2.5 text-white"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {draft.blockedSlots.length === 0 && (
                <p className="text-slate-500">No specific time slots blocked.</p>
              )}
              {draft.blockedSlots.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between border border-slate-800 bg-slate-950/60 px-3 py-2"
                >
                  <span>
                    <strong className="font-mono text-white">{b.date}</strong> ·{' '}
                    <span className="font-mono text-amber-400">{b.time}</span> · {b.reason}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        blockedSlots: draft.blockedSlots.filter((x) => x.id !== b.id),
                      })
                    }
                    className="text-rose-400"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* Staff Access Control & Notification Service Status */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 border border-slate-800 bg-slate-900 p-5 text-xs">
          <div className="flex items-center gap-2">
            <Shield size={15} className="text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Staff Admin Directory</h3>
          </div>
          <form onSubmit={handleAddStaff} className="flex gap-2">
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="staff.member@gmail.com"
              className="flex-1 border border-slate-800 bg-slate-950 px-3 py-2 text-white"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as 'manager' | 'host' | 'owner')}
              className="border border-slate-800 bg-slate-950 px-2.5 py-2 text-white"
            >
              <option value="manager">Manager</option>
              <option value="host">Host</option>
              <option value="owner">Owner</option>
            </select>
            <button
              type="submit"
              className="bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400"
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-800 border border-slate-800">
            {staffList.map((member) => (
              <div
                key={member.email}
                className="flex items-center justify-between px-3 py-2.5"
              >
                <div>
                  <span className="font-medium text-white">{member.email}</span>
                  <span className="ml-2 capitalize text-slate-400">· {member.role}</span>
                </div>
                {member.email !== 'testphysics001@gmail.com' && (
                  <button
                    type="button"
                    onClick={() => adminRemoveStaffEmail(member.email)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 border border-slate-800 bg-slate-900 p-5 text-xs">
          <h3 className="text-sm font-semibold text-white">
            Email & Messaging Integrations
          </h3>
          {integrations ? (
            <div className="space-y-3">
              <div className="border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">SMTP Email Delivery</span>
                  <span
                    className={
                      integrations.email.configured
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }
                  >
                    {integrations.email.configured ? 'Configured' : 'Not Configured'}
                  </span>
                </div>
                {!integrations.email.configured && (
                  <p className="mt-1.5 text-slate-400">
                    Set {integrations.email.missingVars.join(', ')} in server environment secrets to send real customer confirmation & status emails.
                  </p>
                )}
              </div>

              <div className="border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">WhatsApp Business Cloud API</span>
                  <span
                    className={
                      integrations.whatsapp.configured
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                    }
                  >
                    {integrations.whatsapp.configured ? 'Configured' : 'Not Configured'}
                  </span>
                </div>
                {!integrations.whatsapp.configured && (
                  <p className="mt-1.5 text-slate-400">
                    Optional: configure {integrations.whatsapp.missingVars.join(', ')} in environment secrets to enable WhatsApp alerts.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-slate-400">Checking server integration status...</p>
          )}
        </div>
      </div>
    </div>
  );
}
