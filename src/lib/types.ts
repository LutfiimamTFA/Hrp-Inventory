import { Timestamp } from "firebase/firestore";

export type ItemStatus = "available" | "borrowed" | "maintenance" | "broken" | "inactive";

export interface InventoryItem {
  id: string;
  itemName: string;
  itemCode: string;
  category: string;
  brand: string;
  serialNumber: string;
  location: string;
  condition: string;
  status: ItemStatus;
  qrCodeValue: string;
  currentBorrowingId: string | null;
  currentBorrowerUid: string | null;
  currentBorrowerName: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type BorrowingStatus = "borrowed" | "returned";

export interface InventoryBorrowing {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  borrowedByUid: string;
  borrowedByName: string;
  borrowedByEmail: string;
  borrowedAt: Timestamp | null;
  estimatedReturnAt: Timestamp | null;
  returnedAt: Timestamp | null;
  status: BorrowingStatus;
  borrowNotes: string;
  returnCondition: string;
  returnNotes: string;
}

export type LogAction = "created" | "borrowed" | "returned" | "updated";

export interface InventoryLog {
  id: string;
  itemId: string;
  action: LogAction;
  userUid: string;
  userName: string;
  timestamp: Timestamp | null;
  detail: string;
}

export interface EmployeeProfile {
  uid: string;
  name: string;
  email: string;
  isActive: boolean;
  isSuperAdmin?: boolean;
  [key: string]: unknown;
}
