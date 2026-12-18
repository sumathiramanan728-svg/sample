import type { Timestamp } from 'firebase/firestore';

export type GenderPolicy = 'boys' | 'girls' | 'coed';
export type SharingType = 'single' | 'double' | 'triple' | 'quad';
export type RoomStatus = 'available' | 'full' | 'maintenance';
export type IdProofType = 'Aadhaar' | 'Passport' | 'Driving License' | 'PAN';
export type BookingStatus =
  | 'pending'
  | 'approved'
  | 'checked_in'
  | 'checked_out'
  | 'rejected'
  | 'cancelled';
export type ResidentStatus = 'active' | 'notice' | 'vacated';
export type RentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMethod = 'none' | 'upi' | 'cash' | 'bank_transfer' | 'card';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  monthPattern: /^\d{4}-\d{2}$/,
  pgNameMax: 120,
  cityMax: 80,
  addressMax: 300,
  descriptionMax: 800,
  amenitiesMaxCount: 12,
  amenityMaxLength: 40,
  roomNumberMax: 32,
  floorMax: 32,
  maxBeds: 20,
  maxRent: 500000,
  maxDeposit: 1000000,
  fullNameMax: 120,
  emailMax: 160,
  phoneMax: 24,
  emergencyContactMax: 80,
  idProofNumberMax: 40,
  occupationMax: 120,
  notesMax: 500,
  invoiceNotesMax: 300,
  transactionRefMax: 80,
} as const;

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'manager';
  createdAt?: Timestamp | null;
}

export interface PgProperty {
  id: string;
  name: string;
  city: string;
  address: string;
  genderPolicy: GenderPolicy;
  description: string;
  amenities: string[];
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PgRoom {
  id: string;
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
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PgBooking {
  id: string;
  pgId: string;
  pgName: string;
  roomId: string;
  roomNumber: string;
  monthlyRent: number;
  securityDeposit: number;
  guestUid: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  emergencyContact: string;
  idProofType: IdProofType;
  idProofNumber: string;
  occupation: string;
  moveInDate: string;
  notes: string;
  status: BookingStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PgResident {
  id: string;
  pgId: string;
  pgName: string;
  roomId: string;
  roomNumber: string;
  bedLabel: string;
  bookingId: string;
  guestUid: string;
  fullName: string;
  email: string;
  phone: string;
  emergencyContact: string;
  idProofType: IdProofType;
  idProofNumber: string;
  occupation: string;
  moveInDate: string;
  moveOutDate: string;
  monthlyRent: number;
  securityDeposit: number;
  depositPaid: boolean;
  status: ResidentStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RentInvoice {
  id: string;
  billingMonth: string; // YYYY-MM
  residentId: string;
  guestUid: string;
  residentName: string;
  residentPhone: string;
  pgId: string;
  pgName: string;
  roomId: string;
  roomNumber: string;
  baseRent: number;
  extraCharges: number;
  totalDue: number;
  amountPaid: number;
  status: RentStatus;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  dueDate: string;
  paidAt: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
