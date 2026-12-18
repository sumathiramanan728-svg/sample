import React, { useMemo, useState } from 'react';
import { BedDouble, Building2, Edit3, Plus, Trash2, X } from 'lucide-react';
import {
  createPgProperty,
  createRoom,
  deletePgProperty,
  deleteRoom,
  updatePgProperty,
  updateRoom,
} from '../lib/pgService';
import type { GenderPolicy, PgProperty, PgRoom, RoomStatus, SharingType } from '../types/pg';

interface PgPropertiesManagerProps {
  properties: PgProperty[];
  rooms: PgRoom[];
  onRefresh: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

const DEFAULT_AMENITIES = [
  'Wi-Fi',
  '3-Time Meals',
  'Laundry',
  'Power Backup',
  'CCTV Security',
  'Housekeeping',
  'RO Water',
  'Parking',
];

export function PgPropertiesManager({
  properties,
  rooms,
  onRefresh,
  onSeedSampleData,
  seeding,
}: PgPropertiesManagerProps) {
  const [selectedPgId, setSelectedPgId] = useState<string>('');
  const [pgModalOpen, setPgModalOpen] = useState(false);
  const [editingPg, setEditingPg] = useState<PgProperty | null>(null);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<PgRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // PG form state
  const [pgName, setPgName] = useState('');
  const [pgCity, setPgCity] = useState('');
  const [pgAddress, setPgAddress] = useState('');
  const [pgGender, setPgGender] = useState<GenderPolicy>('coed');
  const [pgDescription, setPgDescription] = useState('');
  const [pgAmenities, setPgAmenities] = useState<string[]>(['Wi-Fi', 'Housekeeping']);

  // Room form state
  const [roomPgId, setRoomPgId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [roomFloor, setRoomFloor] = useState('1st Floor');
  const [roomSharing, setRoomSharing] = useState<SharingType>('double');
  const [roomTotalBeds, setRoomTotalBeds] = useState(2);
  const [roomOccupiedBeds, setRoomOccupiedBeds] = useState(0);
  const [roomRent, setRoomRent] = useState(9500);
  const [roomDeposit, setRoomDeposit] = useState(15000);
  const [roomAc, setRoomAc] = useState(true);
  const [roomBath, setRoomBath] = useState(true);
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('available');

  const activePg = useMemo(
    () => properties.find((p) => p.id === selectedPgId) ?? properties[0] ?? null,
    [properties, selectedPgId]
  );

  const visibleRooms = useMemo(() => {
    if (!activePg) return [];
    return rooms
      .filter((r) => r.pgId === activePg.id)
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
  }, [rooms, activePg]);

  const openAddPg = () => {
    setEditingPg(null);
    setPgName('');
    setPgCity('');
    setPgAddress('');
    setPgGender('coed');
    setPgDescription('');
    setPgAmenities(['Wi-Fi', 'Housekeeping']);
    setError(null);
    setPgModalOpen(true);
  };

  const openEditPg = (pg: PgProperty) => {
    setEditingPg(pg);
    setPgName(pg.name);
    setPgCity(pg.city);
    setPgAddress(pg.address);
    setPgGender(pg.genderPolicy);
    setPgDescription(pg.description);
    setPgAmenities(pg.amenities);
    setError(null);
    setPgModalOpen(true);
  };

  const openAddRoom = (pg: PgProperty) => {
    setEditingRoom(null);
    setRoomPgId(pg.id);
    setRoomNumber('');
    setRoomFloor('1st Floor');
    setRoomSharing('double');
    setRoomTotalBeds(2);
    setRoomOccupiedBeds(0);
    setRoomRent(9500);
    setRoomDeposit(15000);
    setRoomAc(true);
    setRoomBath(true);
    setRoomStatus('available');
    setError(null);
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: PgRoom) => {
    setEditingRoom(room);
    setRoomPgId(room.pgId);
    setRoomNumber(room.roomNumber);
    setRoomFloor(room.floor);
    setRoomSharing(room.sharingType);
    setRoomTotalBeds(room.totalBeds);
    setRoomOccupiedBeds(room.occupiedBeds);
    setRoomRent(room.monthlyRent);
    setRoomDeposit(room.securityDeposit);
    setRoomAc(room.hasAc);
    setRoomBath(room.hasAttachedBath);
    setRoomStatus(room.status);
    setError(null);
    setRoomModalOpen(true);
  };

  const handleSavePg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pgName.trim().length < 2 || pgCity.trim().length < 2 || pgAddress.trim().length < 5) {
      setError('Please enter a valid PG name, city, and full street address.');
      return;
    }

    setSaving(true);
    try {
      if (editingPg) {
        await updatePgProperty(editingPg.id, {
          name: pgName,
          city: pgCity,
          address: pgAddress,
          genderPolicy: pgGender,
          description: pgDescription,
          amenities: pgAmenities,
        });
      } else {
        const newId = await createPgProperty({
          name: pgName,
          city: pgCity,
          address: pgAddress,
          genderPolicy: pgGender,
          description: pgDescription,
          amenities: pgAmenities,
        });
        setSelectedPgId(newId);
      }
      await onRefresh();
      setPgModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save PG property.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const targetPg = properties.find((p) => p.id === roomPgId);
    if (!targetPg) {
      setError('Selected PG property not found.');
      return;
    }
    if (!roomNumber.trim()) {
      setError('Room number is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingRoom) {
        await updateRoom(editingRoom.id, {
          pgName: targetPg.name,
          roomNumber,
          floor: roomFloor,
          sharingType: roomSharing,
          totalBeds: roomTotalBeds,
          occupiedBeds: roomOccupiedBeds,
          monthlyRent: roomRent,
          securityDeposit: roomDeposit,
          hasAc: roomAc,
          hasAttachedBath: roomBath,
          status: roomStatus,
        });
      } else {
        await createRoom({
          pgId: targetPg.id,
          pgName: targetPg.name,
          roomNumber,
          floor: roomFloor,
          sharingType: roomSharing,
          totalBeds: roomTotalBeds,
          occupiedBeds: roomOccupiedBeds,
          monthlyRent: roomRent,
          securityDeposit: roomDeposit,
          hasAc: roomAc,
          hasAttachedBath: roomBath,
          status: roomStatus,
        });
      }
      await onRefresh();
      setRoomModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save room.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePg = async (pg: PgProperty) => {
    setError(null);
    const pgRooms = rooms.filter((r) => r.pgId === pg.id);
    if (pgRooms.length > 0) {
      setError(
        `Remove all ${pgRooms.length} room(s) in "${pg.name}" before deleting the property.`
      );
      return;
    }
    try {
      await deletePgProperty(pg.id);
      if (selectedPgId === pg.id) setSelectedPgId('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete PG property.');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    setError(null);
    try {
      await deleteRoom(roomId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete room.');
    }
  };

  const toggleAmenity = (amenity: string) => {
    setPgAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              PG Properties & Room Inventory
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Add paying guest buildings, define room sharing capacities, monthly per-bed rents,
              and security deposits.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {properties.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedSampleData}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                {seeding ? 'Seeding...' : 'Seed Sample PGs'}
              </button>
            )}
            <button
              type="button"
              onClick={openAddPg}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add PG Property</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {properties.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <Building2 className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-900">No PG properties created yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Add your first PG property and its rooms, or seed two sample properties to explore.
            </p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedSampleData}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Seed Sample PGs
              </button>
              <button
                type="button"
                onClick={openAddPg}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Add PG Property
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* PG Properties List */}
            <div className="space-y-3 lg:col-span-4">
              {properties.map((pg) => {
                const pgRooms = rooms.filter((r) => r.pgId === pg.id);
                const beds = pgRooms.reduce((s, r) => s + r.totalBeds, 0);
                const occupied = pgRooms.reduce((s, r) => s + r.occupiedBeds, 0);
                const isSelected = activePg?.id === pg.id;

                return (
                  <div
                    key={pg.id}
                    onClick={() => setSelectedPgId(pg.id)}
                    className={`cursor-pointer rounded-xl border bg-white p-4 transition-colors ${
                      isSelected ? 'border-blue-500' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-semibold text-slate-900">
                          {pg.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {pg.city} · {pg.genderPolicy.toUpperCase()}
                        </p>
                      </div>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openEditPg(pg)}
                          aria-label={`Edit ${pg.name}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePg(pg)}
                          aria-label={`Delete ${pg.name}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-slate-600">{pg.address}</p>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500 font-mono tabular-nums">
                      <span>{pgRooms.length} rooms</span>
                      <span>
                        {occupied}/{beds} beds occupied
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected PG Room Inventory */}
            <div className="lg:col-span-8">
              {activePg && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {activePg.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {activePg.address}, {activePg.city}
                        {activePg.amenities.length > 0 &&
                          ` · ${activePg.amenities.slice(0, 4).join(' · ')}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAddRoom(activePg)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Room</span>
                    </button>
                  </div>

                  {visibleRooms.length === 0 ? (
                    <div className="p-10 text-center">
                      <BedDouble className="mx-auto h-6 w-6 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-800">
                        No rooms added to this PG yet
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Add rooms with sharing type, bed count, and monthly rent so guests can book.
                      </p>
                      <button
                        type="button"
                        onClick={() => openAddRoom(activePg)}
                        className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        Add First Room
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                            <th className="px-5 py-2.5 font-medium">Room</th>
                            <th className="px-4 py-2.5 font-medium">Sharing</th>
                            <th className="px-4 py-2.5 text-right font-medium">Occupancy</th>
                            <th className="px-4 py-2.5 text-right font-medium">Rent / Mo</th>
                            <th className="px-4 py-2.5 text-right font-medium">Deposit</th>
                            <th className="px-4 py-2.5 font-medium">Features</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {visibleRooms.map((room) => (
                            <tr key={room.id} className="h-11 hover:bg-slate-50/80">
                              <td className="px-5 py-2 font-medium text-slate-900">
                                Room {room.roomNumber}{' '}
                                <span className="font-normal text-slate-400">· {room.floor}</span>
                              </td>
                              <td className="px-4 py-2 capitalize">{room.sharingType}</td>
                              <td className="px-4 py-2 text-right font-mono tabular-nums">
                                {room.occupiedBeds}/{room.totalBeds} beds
                              </td>
                              <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                                ₹{room.monthlyRent.toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-500">
                                ₹{room.securityDeposit.toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-2 text-slate-500">
                                {[
                                  room.hasAc ? 'AC' : 'Non-AC',
                                  room.hasAttachedBath ? 'Attached Bath' : 'Shared Bath',
                                ].join(' · ')}
                              </td>
                              <td className="px-4 py-2">
                                <span
                                  className={`capitalize font-medium ${
                                    room.status === 'available'
                                      ? 'text-emerald-700'
                                      : room.status === 'full'
                                        ? 'text-slate-600'
                                        : 'text-amber-700'
                                  }`}
                                >
                                  {room.status}
                                </span>
                              </td>
                              <td className="px-5 py-2 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditRoom(room)}
                                    aria-label={`Edit room ${room.roomNumber}`}
                                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRoom(room.id)}
                                    aria-label={`Delete room ${room.roomNumber}`}
                                    className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit PG Property Modal */}
      {pgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingPg ? 'Edit PG Property' : 'Add New PG Property'}
              </h3>
              <button
                type="button"
                onClick={() => setPgModalOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePg} className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">PG Name</label>
                  <input
                    required
                    value={pgName}
                    onChange={(e) => setPgName(e.target.value)}
                    placeholder="Emerald Heights PG"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">City</label>
                  <input
                    required
                    value={pgCity}
                    onChange={(e) => setPgCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium text-slate-700">Full Address</label>
                  <input
                    required
                    value={pgAddress}
                    onChange={(e) => setPgAddress(e.target.value)}
                    placeholder="12th Main Road, Indiranagar"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Policy</label>
                  <select
                    value={pgGender}
                    onChange={(e) => setPgGender(e.target.value as GenderPolicy)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="coed">Co-ed</option>
                    <option value="boys">Boys Only</option>
                    <option value="girls">Girls Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={pgDescription}
                  onChange={(e) => setPgDescription(e.target.value)}
                  placeholder="Highlights, meal timings, proximity to transit..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1.5 block font-medium text-slate-700">Amenities</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DEFAULT_AMENITIES.map((amenity) => (
                    <label
                      key={amenity}
                      className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={pgAmenities.includes(amenity)}
                        onChange={() => toggleAmenity(amenity)}
                        className="accent-blue-600"
                      />
                      <span>{amenity}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setPgModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingPg ? 'Save Changes' : 'Create PG'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Room Modal */}
      {roomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add Room Details'}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Room Number</label>
                  <input
                    required
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="204"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Floor</label>
                  <input
                    required
                    value={roomFloor}
                    onChange={(e) => setRoomFloor(e.target.value)}
                    placeholder="2nd Floor"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Sharing Type</label>
                  <select
                    value={roomSharing}
                    onChange={(e) => {
                      const val = e.target.value as SharingType;
                      setRoomSharing(val);
                      if (!editingRoom) {
                        setRoomTotalBeds(
                          val === 'single' ? 1 : val === 'double' ? 2 : val === 'triple' ? 3 : 4
                        );
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="single">Single</option>
                    <option value="double">Double (2-Sharing)</option>
                    <option value="triple">Triple (3-Sharing)</option>
                    <option value="quad">Quad (4-Sharing)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Total Beds</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={roomTotalBeds}
                    onChange={(e) => setRoomTotalBeds(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Occupied Beds</label>
                  <input
                    type="number"
                    min={0}
                    max={roomTotalBeds}
                    value={roomOccupiedBeds}
                    onChange={(e) => setRoomOccupiedBeds(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Monthly Rent (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={roomRent}
                    onChange={(e) => setRoomRent(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Deposit (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={roomDeposit}
                    onChange={(e) => setRoomDeposit(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={roomAc}
                      onChange={(e) => setRoomAc(e.target.checked)}
                      className="accent-blue-600"
                    />
                    <span>Air Conditioned</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={roomBath}
                      onChange={(e) => setRoomBath(e.target.checked)}
                      className="accent-blue-600"
                    />
                    <span>Attached Washroom</span>
                  </label>
                </div>

                <select
                  value={roomStatus}
                  onChange={(e) => setRoomStatus(e.target.value as RoomStatus)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="available">Available</option>
                  <option value="full">Full</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingRoom ? 'Save Room' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
