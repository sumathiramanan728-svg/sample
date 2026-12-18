import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminUser,
  BookingStatus,
  GenderPolicy,
  IdProofType,
  PaymentMethod,
  PgBooking,
  PgProperty,
  PgResident,
  PgRoom,
  RentInvoice,
  ResidentStatus,
  RoomStatus,
  SharingType,
  VALIDATION_LIMITS,
} from '../types/pg';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function makeSafeId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    // Expected if non-admin or permission check; ignore silently
    return false;
  }
}

export async function listAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminUser, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addAdminManager(params: {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'manager';
}): Promise<void> {
  const cleanUid = params.uid.trim();
  if (!VALIDATION_LIMITS.idPattern.test(cleanUid)) {
    throw new Error('User UID must only contain alphanumeric characters, underscores, or hyphens.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: clampText(params.email, VALIDATION_LIMITS.emailMax),
      name: clampText(params.name, VALIDATION_LIMITS.fullNameMax),
      role: params.role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAdminManager(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// PG Properties
export async function listPgProperties(): Promise<PgProperty[]> {
  const path = 'pgProperties';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PgProperty, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPgProperty(input: {
  name: string;
  city: string;
  address: string;
  genderPolicy: GenderPolicy;
  description: string;
  amenities: string[];
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const id = makeSafeId('pg');
  const path = `pgProperties/${id}`;
  const cleanAmenities = input.amenities
    .map((a) => clampText(a, VALIDATION_LIMITS.amenityMaxLength))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.amenitiesMaxCount);

  try {
    await setDoc(doc(db, 'pgProperties', id), {
      name: clampText(input.name, VALIDATION_LIMITS.pgNameMax),
      city: clampText(input.city, VALIDATION_LIMITS.cityMax),
      address: clampText(input.address, VALIDATION_LIMITS.addressMax),
      genderPolicy: input.genderPolicy,
      description: clampText(input.description, VALIDATION_LIMITS.descriptionMax),
      amenities: cleanAmenities,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePgProperty(
  id: string,
  input: {
    name: string;
    city: string;
    address: string;
    genderPolicy: GenderPolicy;
    description: string;
    amenities: string[];
  }
): Promise<void> {
  const path = `pgProperties/${id}`;
  const cleanAmenities = input.amenities
    .map((a) => clampText(a, VALIDATION_LIMITS.amenityMaxLength))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.amenitiesMaxCount);

  try {
    await updateDoc(doc(db, 'pgProperties', id), {
      name: clampText(input.name, VALIDATION_LIMITS.pgNameMax),
      city: clampText(input.city, VALIDATION_LIMITS.cityMax),
      address: clampText(input.address, VALIDATION_LIMITS.addressMax),
      genderPolicy: input.genderPolicy,
      description: clampText(input.description, VALIDATION_LIMITS.descriptionMax),
      amenities: cleanAmenities,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePgProperty(id: string): Promise<void> {
  const path = `pgProperties/${id}`;
  try {
    await deleteDoc(doc(db, 'pgProperties', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// PG Rooms
export async function listRooms(pgId?: string): Promise<PgRoom[]> {
  const path = 'rooms';
  try {
    const q = pgId
      ? query(collection(db, path), where('pgId', '==', pgId), limit(100))
      : query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PgRoom, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createRoom(input: {
  pgId: string;
  pgName: string;
  roomNumber: string;
  floor: string;
  sharingType: SharingType;
  totalBeds: number;
  occupiedBeds: number;
  monthlyRent: number;
  securityDeposit: number;
  hasAc: boolean;
  hasAttachedBath: boolean;
  status: RoomStatus;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const id = makeSafeId('room');
  const path = `rooms/${id}`;
  const totalBeds = Math.max(1, Math.min(VALIDATION_LIMITS.maxBeds, Math.round(input.totalBeds)));
  const occupiedBeds = Math.max(0, Math.min(totalBeds, Math.round(input.occupiedBeds)));
  const computedStatus: RoomStatus =
    input.status === 'maintenance'
      ? 'maintenance'
      : occupiedBeds >= totalBeds
        ? 'full'
        : 'available';

  try {
    await setDoc(doc(db, 'rooms', id), {
      pgId: input.pgId,
      pgName: clampText(input.pgName, VALIDATION_LIMITS.pgNameMax),
      roomNumber: clampText(input.roomNumber, VALIDATION_LIMITS.roomNumberMax),
      floor: clampText(input.floor, VALIDATION_LIMITS.floorMax),
      sharingType: input.sharingType,
      totalBeds,
      occupiedBeds,
      monthlyRent: Math.max(0, Math.min(VALIDATION_LIMITS.maxRent, Number(input.monthlyRent))),
      securityDeposit: Math.max(
        0,
        Math.min(VALIDATION_LIMITS.maxDeposit, Number(input.securityDeposit))
      ),
      hasAc: Boolean(input.hasAc),
      hasAttachedBath: Boolean(input.hasAttachedBath),
      status: computedStatus,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRoom(
  id: string,
  input: {
    pgName: string;
    roomNumber: string;
    floor: string;
    sharingType: SharingType;
    totalBeds: number;
    occupiedBeds: number;
    monthlyRent: number;
    securityDeposit: number;
    hasAc: boolean;
    hasAttachedBath: boolean;
    status: RoomStatus;
  }
): Promise<void> {
  const path = `rooms/${id}`;
  const totalBeds = Math.max(1, Math.min(VALIDATION_LIMITS.maxBeds, Math.round(input.totalBeds)));
  const occupiedBeds = Math.max(0, Math.min(totalBeds, Math.round(input.occupiedBeds)));
  const computedStatus: RoomStatus =
    input.status === 'maintenance'
      ? 'maintenance'
      : occupiedBeds >= totalBeds
        ? 'full'
        : 'available';

  try {
    await updateDoc(doc(db, 'rooms', id), {
      pgName: clampText(input.pgName, VALIDATION_LIMITS.pgNameMax),
      roomNumber: clampText(input.roomNumber, VALIDATION_LIMITS.roomNumberMax),
      floor: clampText(input.floor, VALIDATION_LIMITS.floorMax),
      sharingType: input.sharingType,
      totalBeds,
      occupiedBeds,
      monthlyRent: Math.max(0, Math.min(VALIDATION_LIMITS.maxRent, Number(input.monthlyRent))),
      securityDeposit: Math.max(
        0,
        Math.min(VALIDATION_LIMITS.maxDeposit, Number(input.securityDeposit))
      ),
      hasAc: Boolean(input.hasAc),
      hasAttachedBath: Boolean(input.hasAttachedBath),
      status: computedStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRoom(id: string): Promise<void> {
  const path = `rooms/${id}`;
  try {
    await deleteDoc(doc(db, 'rooms', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Bookings
export async function listBookings(guestUid?: string): Promise<PgBooking[]> {
  const path = 'bookings';
  try {
    const q = guestUid
      ? query(collection(db, path), where('guestUid', '==', guestUid), limit(100))
      : query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PgBooking, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createGuestBooking(input: {
  room: PgRoom;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  emergencyContact: string;
  idProofType: IdProofType;
  idProofNumber: string;
  occupation: string;
  moveInDate: string;
  notes: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in with Google to submit a booking.');

  const id = makeSafeId('bkg');
  const path = `bookings/${id}`;

  try {
    await setDoc(doc(db, 'bookings', id), {
      pgId: input.room.pgId,
      pgName: clampText(input.room.pgName, VALIDATION_LIMITS.pgNameMax),
      roomId: input.room.id,
      roomNumber: clampText(input.room.roomNumber, VALIDATION_LIMITS.roomNumberMax),
      monthlyRent: input.room.monthlyRent,
      securityDeposit: input.room.securityDeposit,
      guestUid: uid,
      guestName: clampText(input.guestName, VALIDATION_LIMITS.fullNameMax),
      guestEmail: clampText(input.guestEmail, VALIDATION_LIMITS.emailMax),
      guestPhone: clampText(input.guestPhone, VALIDATION_LIMITS.phoneMax),
      emergencyContact: clampText(input.emergencyContact, VALIDATION_LIMITS.emergencyContactMax),
      idProofType: input.idProofType,
      idProofNumber: clampText(input.idProofNumber, VALIDATION_LIMITS.idProofNumberMax),
      occupation: clampText(input.occupation, VALIDATION_LIMITS.occupationMax),
      moveInDate: input.moveInDate,
      notes: clampText(input.notes, VALIDATION_LIMITS.notesMax),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelGuestBooking(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
  notes?: string
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (notes !== undefined) {
      payload.notes = clampText(notes, VALIDATION_LIMITS.notesMax);
    }
    await updateDoc(doc(db, 'bookings', bookingId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function checkInBookingToResident(params: {
  booking: PgBooking;
  room: PgRoom;
  bedLabel: string;
  depositPaid: boolean;
}): Promise<string> {
  const residentId = makeSafeId('res');
  const batch = writeBatch(db);

  const nextOccupied = Math.min(params.room.totalBeds, params.room.occupiedBeds + 1);
  const nextStatus: RoomStatus =
    params.room.status === 'maintenance'
      ? 'maintenance'
      : nextOccupied >= params.room.totalBeds
        ? 'full'
        : 'available';

  batch.update(doc(db, 'bookings', params.booking.id), {
    status: 'checked_in',
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'rooms', params.room.id), {
    occupiedBeds: nextOccupied,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'residents', residentId), {
    pgId: params.booking.pgId,
    pgName: params.booking.pgName,
    roomId: params.booking.roomId,
    roomNumber: params.booking.roomNumber,
    bedLabel: clampText(params.bedLabel || `Bed ${nextOccupied}`, 24),
    bookingId: params.booking.id,
    guestUid: params.booking.guestUid,
    fullName: params.booking.guestName,
    email: params.booking.guestEmail,
    phone: params.booking.guestPhone,
    emergencyContact: params.booking.emergencyContact,
    idProofType: params.booking.idProofType,
    idProofNumber: params.booking.idProofNumber,
    occupation: params.booking.occupation,
    moveInDate: params.booking.moveInDate,
    moveOutDate: '',
    monthlyRent: params.room.monthlyRent,
    securityDeposit: params.room.securityDeposit,
    depositPaid: params.depositPaid,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return residentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `residents/${residentId}`);
  }
}

// Residents
export async function listResidents(guestUid?: string): Promise<PgResident[]> {
  const path = 'residents';
  try {
    const q = guestUid
      ? query(collection(db, path), where('guestUid', '==', guestUid), limit(50))
      : query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PgResident, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createDirectResident(input: {
  room: PgRoom;
  bedLabel: string;
  fullName: string;
  email: string;
  phone: string;
  emergencyContact: string;
  idProofType: IdProofType;
  idProofNumber: string;
  occupation: string;
  moveInDate: string;
  monthlyRent: number;
  securityDeposit: number;
  depositPaid: boolean;
}): Promise<string> {
  const residentId = makeSafeId('res');
  const batch = writeBatch(db);

  const nextOccupied = Math.min(input.room.totalBeds, input.room.occupiedBeds + 1);
  const nextStatus: RoomStatus =
    input.room.status === 'maintenance'
      ? 'maintenance'
      : nextOccupied >= input.room.totalBeds
        ? 'full'
        : 'available';

  batch.set(doc(db, 'residents', residentId), {
    pgId: input.room.pgId,
    pgName: input.room.pgName,
    roomId: input.room.id,
    roomNumber: input.room.roomNumber,
    bedLabel: clampText(input.bedLabel || `Bed ${nextOccupied}`, 24),
    bookingId: '',
    guestUid: '',
    fullName: clampText(input.fullName, VALIDATION_LIMITS.fullNameMax),
    email: clampText(input.email, VALIDATION_LIMITS.emailMax),
    phone: clampText(input.phone, VALIDATION_LIMITS.phoneMax),
    emergencyContact: clampText(input.emergencyContact, VALIDATION_LIMITS.emergencyContactMax),
    idProofType: input.idProofType,
    idProofNumber: clampText(input.idProofNumber, VALIDATION_LIMITS.idProofNumberMax),
    occupation: clampText(input.occupation, VALIDATION_LIMITS.occupationMax),
    moveInDate: input.moveInDate,
    moveOutDate: '',
    monthlyRent: Math.max(0, Math.min(VALIDATION_LIMITS.maxRent, Number(input.monthlyRent))),
    securityDeposit: Math.max(
      0,
      Math.min(VALIDATION_LIMITS.maxDeposit, Number(input.securityDeposit))
    ),
    depositPaid: input.depositPaid,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'rooms', input.room.id), {
    occupiedBeds: nextOccupied,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return residentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `residents/${residentId}`);
  }
}

export async function updateResidentRecord(
  resident: PgResident,
  updates: {
    fullName: string;
    email: string;
    phone: string;
    emergencyContact: string;
    occupation: string;
    bedLabel: string;
    monthlyRent: number;
    depositPaid: boolean;
    status: ResidentStatus;
    moveOutDate: string;
  },
  room?: PgRoom
): Promise<void> {
  const path = `residents/${resident.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'residents', resident.id), {
    fullName: clampText(updates.fullName, VALIDATION_LIMITS.fullNameMax),
    email: clampText(updates.email, VALIDATION_LIMITS.emailMax),
    phone: clampText(updates.phone, VALIDATION_LIMITS.phoneMax),
    emergencyContact: clampText(updates.emergencyContact, VALIDATION_LIMITS.emergencyContactMax),
    occupation: clampText(updates.occupation, VALIDATION_LIMITS.occupationMax),
    bedLabel: clampText(updates.bedLabel, 24),
    monthlyRent: Math.max(0, Math.min(VALIDATION_LIMITS.maxRent, Number(updates.monthlyRent))),
    depositPaid: updates.depositPaid,
    status: updates.status,
    moveOutDate: clampText(updates.moveOutDate, 20),
    updatedAt: serverTimestamp(),
  });

  if (room && resident.status !== 'vacated' && updates.status === 'vacated') {
    const nextOccupied = Math.max(0, room.occupiedBeds - 1);
    const nextStatus: RoomStatus =
      room.status === 'maintenance'
        ? 'maintenance'
        : nextOccupied >= room.totalBeds
          ? 'full'
          : 'available';
    batch.update(doc(db, 'rooms', room.id), {
      occupiedBeds: nextOccupied,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteResidentRecord(residentId: string): Promise<void> {
  const path = `residents/${residentId}`;
  try {
    await deleteDoc(doc(db, 'residents', residentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Month-wise Rent Invoices
export async function listRentInvoices(params: {
  billingMonth?: string;
  guestUid?: string;
}): Promise<RentInvoice[]> {
  const path = 'rentInvoices';
  try {
    let q;
    if (params.guestUid && params.billingMonth) {
      q = query(
        collection(db, path),
        where('guestUid', '==', params.guestUid),
        where('billingMonth', '==', params.billingMonth),
        limit(100)
      );
    } else if (params.guestUid) {
      q = query(collection(db, path), where('guestUid', '==', params.guestUid), limit(100));
    } else if (params.billingMonth) {
      q = query(
        collection(db, path),
        where('billingMonth', '==', params.billingMonth),
        limit(200)
      );
    } else {
      q = query(collection(db, path), limit(250));
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RentInvoice, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function generateMonthlyRentInvoices(params: {
  billingMonth: string; // YYYY-MM
  residents: PgResident[];
  existingInvoices: RentInvoice[];
}): Promise<number> {
  const activeResidents = params.residents.filter((r) => r.status !== 'vacated');
  const existingResidentIds = new Set(
    params.existingInvoices
      .filter((inv) => inv.billingMonth === params.billingMonth)
      .map((inv) => inv.residentId)
  );

  const toCreate = activeResidents.filter((r) => !existingResidentIds.has(r.id));
  if (toCreate.length === 0) return 0;

  const dueDate = `${params.billingMonth}-05`;
  const batch = writeBatch(db);

  for (const res of toCreate) {
    const invoiceId = `inv_${params.billingMonth.replace('-', '')}_${res.id}`;
    batch.set(doc(db, 'rentInvoices', invoiceId), {
      billingMonth: params.billingMonth,
      residentId: res.id,
      guestUid: res.guestUid,
      residentName: res.fullName,
      residentPhone: res.phone,
      pgId: res.pgId,
      pgName: res.pgName,
      roomId: res.roomId,
      roomNumber: res.roomNumber,
      baseRent: res.monthlyRent,
      extraCharges: 0,
      totalDue: res.monthlyRent,
      amountPaid: 0,
      status: 'unpaid',
      paymentMethod: 'none',
      transactionRef: '',
      dueDate,
      paidAt: '',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return toCreate.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'rentInvoices');
  }
}

export async function updateRentInvoicePayment(
  invoice: RentInvoice,
  updates: {
    extraCharges: number;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    transactionRef: string;
    paidAt: string;
    notes: string;
  }
): Promise<void> {
  const path = `rentInvoices/${invoice.id}`;
  const safeExtra = Math.max(0, Math.min(200000, Number(updates.extraCharges) || 0));
  const totalDue = invoice.baseRent + safeExtra;
  const safePaid = Math.max(0, Math.min(totalDue, Number(updates.amountPaid) || 0));

  const nextStatus =
    safePaid >= totalDue && totalDue > 0 ? 'paid' : safePaid > 0 ? 'partial' : 'unpaid';

  try {
    await updateDoc(doc(db, 'rentInvoices', invoice.id), {
      baseRent: invoice.baseRent,
      extraCharges: safeExtra,
      totalDue,
      amountPaid: safePaid,
      status: nextStatus,
      paymentMethod: safePaid === 0 ? 'none' : updates.paymentMethod,
      transactionRef: clampText(updates.transactionRef, VALIDATION_LIMITS.transactionRefMax),
      dueDate: invoice.dueDate,
      paidAt:
        safePaid > 0
          ? clampText(updates.paidAt || new Date().toISOString().slice(0, 10), 40)
          : '',
      notes: clampText(updates.notes, VALIDATION_LIMITS.invoiceNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seedSamplePgPropertiesAndRooms(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin sign-in required.');

  const batch = writeBatch(db);
  const pg1Id = 'pg_sample_emerald_heights';
  const pg2Id = 'pg_sample_oakridge_ladies';

  batch.set(doc(db, 'pgProperties', pg1Id), {
    name: 'Emerald Heights Co-Living PG',
    city: 'Bengaluru',
    address: '42, 12th Main Road, Indiranagar HAL 2nd Stage',
    genderPolicy: 'coed',
    description:
      'Modern serviced paying guest residence near metro station with high-speed fiber Wi-Fi, 3-time home-style meals, and biometric access.',
    amenities: ['Wi-Fi', '3-Time Meals', 'Laundry', 'Power Backup', 'CCTV Security', 'Housekeeping'],
    createdByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'pgProperties', pg2Id), {
    name: 'Oakridge Women Residency',
    city: 'Pune',
    address: '18, Lane 5, Koregaon Park Annexe',
    genderPolicy: 'girls',
    description:
      'Quiet, secure women-only PG accommodation with 24/7 warden, study lounges, attached balconies, and nutritious meals.',
    amenities: ['Wi-Fi', 'Meals Included', '24/7 Warden', 'Study Desk', 'RO Water', 'Two-Wheeler Parking'],
    createdByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const sampleRooms: Array<Omit<PgRoom, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'room_sample_eh_101',
      pgId: pg1Id,
      pgName: 'Emerald Heights Co-Living PG',
      roomNumber: '101',
      floor: '1st Floor',
      sharingType: 'single',
      totalBeds: 1,
      occupiedBeds: 0,
      monthlyRent: 16500,
      securityDeposit: 20000,
      hasAc: true,
      hasAttachedBath: true,
      status: 'available',
      createdByUid: uid,
    },
    {
      id: 'room_sample_eh_204',
      pgId: pg1Id,
      pgName: 'Emerald Heights Co-Living PG',
      roomNumber: '204',
      floor: '2nd Floor',
      sharingType: 'double',
      totalBeds: 2,
      occupiedBeds: 1,
      monthlyRent: 10500,
      securityDeposit: 15000,
      hasAc: true,
      hasAttachedBath: true,
      status: 'available',
      createdByUid: uid,
    },
    {
      id: 'room_sample_eh_302',
      pgId: pg1Id,
      pgName: 'Emerald Heights Co-Living PG',
      roomNumber: '302',
      floor: '3rd Floor',
      sharingType: 'triple',
      totalBeds: 3,
      occupiedBeds: 1,
      monthlyRent: 8200,
      securityDeposit: 10000,
      hasAc: false,
      hasAttachedBath: true,
      status: 'available',
      createdByUid: uid,
    },
    {
      id: 'room_sample_or_102',
      pgId: pg2Id,
      pgName: 'Oakridge Women Residency',
      roomNumber: '102',
      floor: '1st Floor',
      sharingType: 'double',
      totalBeds: 2,
      occupiedBeds: 0,
      monthlyRent: 11200,
      securityDeposit: 15000,
      hasAc: true,
      hasAttachedBath: true,
      status: 'available',
      createdByUid: uid,
    },
    {
      id: 'room_sample_or_205',
      pgId: pg2Id,
      pgName: 'Oakridge Women Residency',
      roomNumber: '205',
      floor: '2nd Floor',
      sharingType: 'triple',
      totalBeds: 3,
      occupiedBeds: 2,
      monthlyRent: 7800,
      securityDeposit: 10000,
      hasAc: false,
      hasAttachedBath: false,
      status: 'available',
      createdByUid: uid,
    },
  ];

  for (const r of sampleRooms) {
    const { id, ...rest } = r;
    batch.set(doc(db, 'rooms', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'pgProperties');
  }
}
