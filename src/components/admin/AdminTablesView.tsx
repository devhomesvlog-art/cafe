import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Power, Save, Trash2 } from 'lucide-react';
import {
  adminDeleteTable,
  adminSaveTable,
  buildLockId,
  formatTime12h,
  getTodayInIST,
  subscribeSlotLocksByDate,
} from '../../services/reservationService';
import type { DiningTable, SeatingArea, SlotLock } from '../../types/restaurant';

interface Props {
  tables: DiningTable[];
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminTablesView({ tables, onToast }: Props) {
  const [checkDate, setCheckDate] = useState(getTodayInIST());
  const [checkTime, setCheckTime] = useState('19:30');
  const [slotLocks, setSlotLocks] = useState<SlotLock[]>([]);

  // New / Edit table form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tableId, setTableId] = useState('');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [minGuests, setMinGuests] = useState(1);
  const [seatingArea, setSeatingArea] = useState<SeatingArea>('indoor');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return subscribeSlotLocksByDate(checkDate, setSlotLocks);
  }, [checkDate]);

  const occupiedMap = useMemo(() => {
    const map = new Map<string, SlotLock>();
    slotLocks.forEach((lock) => {
      if (lock.status === 'active') {
        map.set(buildLockId(lock.date, lock.time, lock.tableId), lock);
      }
    });
    return map;
  }, [slotLocks]);

  const resetForm = () => {
    setEditingId(null);
    setTableId('');
    setName('');
    setCapacity(4);
    setMinGuests(1);
    setSeatingArea('indoor');
    setNotes('');
    setIsActive(true);
  };

  const startEdit = (t: DiningTable) => {
    setEditingId(t.id);
    setTableId(t.id);
    setName(t.name);
    setCapacity(t.capacity);
    setMinGuests(t.minGuests);
    setSeatingArea(t.seatingArea);
    setNotes(t.notes || '');
    setIsActive(t.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = (editingId || tableId)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (!cleanId || !name.trim()) {
      onToast('Table ID and Name are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminSaveTable({
        id: cleanId,
        name: name.trim(),
        capacity,
        minGuests: Math.min(minGuests, capacity),
        seatingArea,
        isActive,
        notes: notes.trim(),
      });
      onToast(`Saved ${name.trim()} (${cleanId}).`);
      resetForm();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save table.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (table: DiningTable) => {
    try {
      await adminSaveTable({ ...table, isActive: !table.isActive });
      onToast(`${table.name} ${!table.isActive ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update table.', 'error');
    }
  };

  const handleDelete = async (table: DiningTable) => {
    try {
      await adminDeleteTable(table.id);
      onToast(`Removed ${table.name}.`);
      if (editingId === table.id) resetForm();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete table.', 'error');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Floor Plan & Live Slot Inspector */}
      <div className="space-y-4 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-slate-900 p-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Floor Tables & Live Occupancy
            </h2>
            <p className="text-xs text-slate-400">
              Total active capacity:{' '}
              <span className="font-mono text-amber-400 tabular-nums">
                {tables.filter((t) => t.isActive).reduce((s, t) => s + t.capacity, 0)} seats
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Check slot:</span>
            <input
              type="date"
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              className="border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white [color-scheme:dark]"
            />
            <input
              type="time"
              value={checkTime}
              onChange={(e) => setCheckTime(e.target.value)}
              className="border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white [color-scheme:dark]"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Table</th>
                <th className="px-4 py-3 font-medium">Area</th>
                <th className="px-4 py-3 font-medium">Capacity</th>
                <th className="px-4 py-3 font-medium">
                  Status ({formatTime12h(checkTime)})
                </th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {tables.map((t) => {
                const lock = occupiedMap.get(buildLockId(checkDate, checkTime, t.id));
                return (
                  <tr key={t.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{t.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{t.id}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-300">
                      {t.seatingArea}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                      {t.minGuests}–{t.capacity} guests
                    </td>
                    <td className="px-4 py-3">
                      {!t.isActive ? (
                        <span className="border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                          Disabled
                        </span>
                      ) : lock ? (
                        <span className="border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300">
                          Reserved
                        </span>
                      ) : (
                        <span className="border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                          Available
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(t)}
                          className="border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:border-amber-400"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(t)}
                          title={t.isActive ? 'Disable table' : 'Enable table'}
                          className="border border-slate-700 p-1 text-slate-300 hover:text-amber-400"
                        >
                          <Power size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          title="Delete table"
                          className="border border-slate-700 p-1 text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Add / Edit Table Form */}
      <div className="lg:col-span-4">
        <form
          onSubmit={handleSave}
          className="space-y-4 border border-slate-800 bg-slate-900 p-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Plus size={15} className="text-amber-400" />
              {editingId ? `Edit ${editingId}` : 'Add New Table'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>

          <label className="block">
            <span className="text-xs text-slate-400">Unique Table ID</span>
            <input
              type="text"
              required
              disabled={Boolean(editingId)}
              value={tableId}
              onChange={(e) => setTableId(e.target.value)}
              placeholder="e.g., T13"
              className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-amber-400 disabled:opacity-50"
            />
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Display Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Table 13"
              className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-400">Min Guests</span>
              <input
                type="number"
                min={1}
                max={30}
                value={minGuests}
                onChange={(e) => setMinGuests(Number(e.target.value))}
                className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Max Capacity</span>
              <input
                type="number"
                min={1}
                max={30}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs text-slate-400">Seating Area</span>
            <select
              value={seatingArea}
              onChange={(e) => setSeatingArea(e.target.value as SeatingArea)}
              className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            >
              <option value="indoor">Indoor Dining Room</option>
              <option value="outdoor">Courtyard Terrace</option>
              <option value="private">Private Chef's Alcove</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-slate-400">Location Notes</span>
            <input
              type="text"
              maxLength={240}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Corner banquette near bar"
              className="mt-1 w-full border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-amber-500"
            />
            <span>Table active for online reservations</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Save size={14} />
            {saving ? 'Saving...' : editingId ? 'Update Table' : 'Add Table'}
          </button>
        </form>
      </div>
    </div>
  );
}
