import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { InventoryItem, InventoryBorrowing, InventoryLog } from "./types";

const ITEMS = "inventory_items";
const BORROWINGS = "inventory_borrowings";
const LOGS = "inventory_logs";

export function itemFromSnap(id: string, data: Record<string, unknown>): InventoryItem {
  return {
    id,
    itemName: (data.itemName as string) || "",
    itemCode: (data.itemCode as string) || "",
    category: (data.category as string) || "",
    brand: (data.brand as string) || "",
    serialNumber: (data.serialNumber as string) || "",
    location: (data.location as string) || "",
    condition: (data.condition as string) || "",
    status: (data.status as InventoryItem["status"]) || "available",
    qrCodeValue: (data.qrCodeValue as string) || "",
    currentBorrowingId: (data.currentBorrowingId as string) || null,
    currentBorrowerUid: (data.currentBorrowerUid as string) || null,
    currentBorrowerName: (data.currentBorrowerName as string) || null,
    createdAt: (data.createdAt as Timestamp) || null,
    updatedAt: (data.updatedAt as Timestamp) || null,
  };
}

export async function getItemById(itemId: string): Promise<InventoryItem | null> {
  const snap = await getDoc(doc(db, ITEMS, itemId));
  if (!snap.exists()) return null;
  return itemFromSnap(snap.id, snap.data());
}

/** QR codes encode the Firestore document id directly. */
export async function getItemByQrValue(qrValue: string): Promise<InventoryItem | null> {
  const direct = await getItemById(qrValue);
  if (direct) return direct;

  const q = query(collection(db, ITEMS), where("qrCodeValue", "==", qrValue));
  const snaps = await getDocs(q);
  if (snaps.empty) return null;
  const first = snaps.docs[0];
  return itemFromSnap(first.id, first.data());
}

export async function listItems(): Promise<InventoryItem[]> {
  const q = query(collection(db, ITEMS), orderBy("itemName"));
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => itemFromSnap(d.id, d.data()));
}

export async function createItem(input: {
  itemName: string;
  itemCode: string;
  category: string;
  brand: string;
  serialNumber: string;
  location: string;
  condition: string;
  createdByUid: string;
  createdByName: string;
}): Promise<string> {
  const itemRef = await addDoc(collection(db, ITEMS), {
    itemName: input.itemName,
    itemCode: input.itemCode,
    category: input.category,
    brand: input.brand,
    serialNumber: input.serialNumber,
    location: input.location,
    condition: input.condition,
    status: "available",
    qrCodeValue: "",
    currentBorrowingId: null,
    currentBorrowerUid: null,
    currentBorrowerName: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // QR value = document id, so the printed code always resolves uniquely.
  await updateDoc(itemRef, { qrCodeValue: itemRef.id });

  await addDoc(collection(db, LOGS), {
    itemId: itemRef.id,
    action: "created",
    userUid: input.createdByUid,
    userName: input.createdByName,
    timestamp: serverTimestamp(),
    detail: `Item "${input.itemName}" (${input.itemCode}) dibuat`,
  });

  return itemRef.id;
}

export async function borrowItem(input: {
  itemId: string;
  estimatedReturnAt: Date;
  borrowNotes: string;
  borrowedByUid: string;
  borrowedByName: string;
  borrowedByEmail: string;
}): Promise<void> {
  const itemRef = doc(db, ITEMS, input.itemId);
  const borrowingRef = doc(collection(db, BORROWINGS));

  await runTransaction(db, async (tx) => {
    const itemSnap = await tx.get(itemRef);
    if (!itemSnap.exists()) throw new Error("Barang tidak ditemukan.");
    const item = itemSnap.data() as Record<string, unknown>;
    if (item.status !== "available") {
      throw new Error("Barang sedang tidak tersedia untuk dipinjam.");
    }

    tx.set(borrowingRef, {
      itemId: input.itemId,
      itemName: item.itemName,
      itemCode: item.itemCode,
      borrowedByUid: input.borrowedByUid,
      borrowedByName: input.borrowedByName,
      borrowedByEmail: input.borrowedByEmail,
      borrowedAt: serverTimestamp(),
      estimatedReturnAt: Timestamp.fromDate(input.estimatedReturnAt),
      returnedAt: null,
      status: "borrowed",
      borrowNotes: input.borrowNotes,
      returnCondition: "",
      returnNotes: "",
    });

    tx.update(itemRef, {
      status: "borrowed",
      currentBorrowingId: borrowingRef.id,
      currentBorrowerUid: input.borrowedByUid,
      currentBorrowerName: input.borrowedByName,
      updatedAt: serverTimestamp(),
    });

    const logRef = doc(collection(db, LOGS));
    tx.set(logRef, {
      itemId: input.itemId,
      action: "borrowed",
      userUid: input.borrowedByUid,
      userName: input.borrowedByName,
      timestamp: serverTimestamp(),
      detail: `Dipinjam oleh ${input.borrowedByName}`,
    });
  });
}

export async function returnItem(input: {
  itemId: string;
  returnCondition: string;
  returnNotes: string;
  returnedByUid: string;
  returnedByName: string;
}): Promise<void> {
  const itemRef = doc(db, ITEMS, input.itemId);

  await runTransaction(db, async (tx) => {
    const itemSnap = await tx.get(itemRef);
    if (!itemSnap.exists()) throw new Error("Barang tidak ditemukan.");
    const item = itemSnap.data() as Record<string, unknown>;

    if (item.status !== "borrowed" || item.currentBorrowerUid !== input.returnedByUid) {
      throw new Error("Barang ini tidak sedang dipinjam oleh Anda.");
    }
    if (!item.currentBorrowingId) {
      throw new Error("Data peminjaman tidak ditemukan.");
    }

    const borrowingRef = doc(db, BORROWINGS, item.currentBorrowingId as string);
    tx.update(borrowingRef, {
      status: "returned",
      returnedAt: serverTimestamp(),
      returnCondition: input.returnCondition,
      returnNotes: input.returnNotes,
    });

    tx.update(itemRef, {
      status: "available",
      condition: input.returnCondition || item.condition,
      currentBorrowingId: null,
      currentBorrowerUid: null,
      currentBorrowerName: null,
      updatedAt: serverTimestamp(),
    });

    const logRef = doc(collection(db, LOGS));
    tx.set(logRef, {
      itemId: input.itemId,
      action: "returned",
      userUid: input.returnedByUid,
      userName: input.returnedByName,
      timestamp: serverTimestamp(),
      detail: `Dikembalikan oleh ${input.returnedByName}`,
    });
  });
}

function borrowingFromSnap(id: string, data: Record<string, unknown>): InventoryBorrowing {
  return {
    id,
    itemId: (data.itemId as string) || "",
    itemName: (data.itemName as string) || "",
    itemCode: (data.itemCode as string) || "",
    borrowedByUid: (data.borrowedByUid as string) || "",
    borrowedByName: (data.borrowedByName as string) || "",
    borrowedByEmail: (data.borrowedByEmail as string) || "",
    borrowedAt: (data.borrowedAt as Timestamp) || null,
    estimatedReturnAt: (data.estimatedReturnAt as Timestamp) || null,
    returnedAt: (data.returnedAt as Timestamp) || null,
    status: (data.status as InventoryBorrowing["status"]) || "borrowed",
    borrowNotes: (data.borrowNotes as string) || "",
    returnCondition: (data.returnCondition as string) || "",
    returnNotes: (data.returnNotes as string) || "",
  };
}

export async function listMyBorrowings(uid: string): Promise<InventoryBorrowing[]> {
  const q = query(
    collection(db, BORROWINGS),
    where("borrowedByUid", "==", uid),
    orderBy("borrowedAt", "desc")
  );
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => borrowingFromSnap(d.id, d.data()));
}

export async function listAllBorrowings(): Promise<InventoryBorrowing[]> {
  const q = query(collection(db, BORROWINGS), orderBy("borrowedAt", "desc"));
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => borrowingFromSnap(d.id, d.data()));
}

function logFromSnap(id: string, data: Record<string, unknown>): InventoryLog {
  return {
    id,
    itemId: (data.itemId as string) || "",
    action: (data.action as InventoryLog["action"]) || "updated",
    userUid: (data.userUid as string) || "",
    userName: (data.userName as string) || "",
    timestamp: (data.timestamp as Timestamp) || null,
    detail: (data.detail as string) || "",
  };
}

export async function listLogsForItem(itemId: string): Promise<InventoryLog[]> {
  const q = query(
    collection(db, LOGS),
    where("itemId", "==", itemId),
    orderBy("timestamp", "desc")
  );
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => logFromSnap(d.id, d.data()));
}
