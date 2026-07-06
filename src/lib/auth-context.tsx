"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { collection, doc, getDoc, getDocs, limit, query, where } from "firebase/firestore";
import { auth, db, EMPLOYEE_PROFILES_COLLECTION } from "./firebase";
import { EmployeeProfile } from "./types";

interface AuthState {
  user: User | null;
  profile: EmployeeProfile | null;
  loading: boolean;
  /** A karyawan doc was found in HRP and is active - allowed into /scan, /my-borrowings, /item/[id] */
  isAuthorized: boolean;
  /** role super-admin / hrd (or admin_inventory) - allowed into /admin/* */
  isSuperAdmin: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  loading: true,
  isAuthorized: false,
  isSuperAdmin: false,
  logout: async () => {},
});

const NON_EMPLOYEE_ROLES = new Set(["kandidat"]);
const ADMIN_ROLES = new Set(["super-admin", "superadmin", "hrd", "admin_inventory"]);
const EMPLOYEE_COLLECTIONS = unique([
  "employee_profiles",
  "employees",
  "users",
  "user_profiles",
  "employeeProfiles",
  EMPLOYEE_PROFILES_COLLECTION,
]);
const UID_LOOKUP_FIELDS = ["uid", "userId", "authUid"] as const;
const STATUS_TEXT_FIELDS = ["status", "employmentStatus", "employeeStatus", "workStatus"] as const;
const RESIGN_BOOLEAN_FIELDS = ["isResigned", "resigned", "isResign"] as const;
const ACTIVE_TEXT_VALUES = new Set(["active", "aktif"]);

interface EmployeeLookupResult {
  collectionName: string;
  docId: string;
  data: Record<string, unknown>;
}

interface EmployeeStatusResult {
  isActive: boolean;
  field: string;
  value: unknown;
}

function unique(values: string[]): string[] {
  return values.filter((value, index, list) => value && list.indexOf(value) === index);
}

function readString(data: Record<string, unknown>, fields: string[]): string {
  for (const field of fields) {
    const value = data[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function isInactiveText(value: string): boolean {
  const normalized = normalizeText(value).replace(/[_-]+/g, " ");
  return (
    normalized === "inactive" ||
    normalized === "not active" ||
    normalized === "non active" ||
    normalized === "nonaktif" ||
    normalized === "non aktif" ||
    normalized === "tidak aktif" ||
    normalized === "resign" ||
    normalized === "resigned" ||
    normalized === "terminated" ||
    normalized === "berhenti" ||
    normalized === "keluar" ||
    normalized.includes("resign")
  );
}

function readActiveFlag(data: Record<string, unknown>): boolean {
  return readEmployeeStatus(data).isActive;
}

function readEmployeeStatus(data: Record<string, unknown>): EmployeeStatusResult {
  if (data.isActive === false) return { isActive: false, field: "isActive", value: data.isActive };
  if (data.active === false) return { isActive: false, field: "active", value: data.active };

  for (const field of RESIGN_BOOLEAN_FIELDS) {
    if (data[field] === true) return { isActive: false, field, value: data[field] };
  }

  for (const field of STATUS_TEXT_FIELDS) {
    const value = data[field];
    if (typeof value === "string" && isInactiveText(value)) {
      return { isActive: false, field, value };
    }
  }

  if (data.isActive === true) return { isActive: true, field: "isActive", value: data.isActive };
  if (data.active === true) return { isActive: true, field: "active", value: data.active };

  for (const field of STATUS_TEXT_FIELDS) {
    const value = data[field];
    if (typeof value === "string" && ACTIVE_TEXT_VALUES.has(normalizeText(value))) {
      return { isActive: true, field, value };
    }
  }

  return {
    isActive: true,
    field: "default",
    value: "no inactive/resign marker",
  };
}

function readRole(data: Record<string, unknown>): string {
  return typeof data.role === "string" ? data.role.toLowerCase() : "";
}

function readIsEmployee(data: Record<string, unknown>): boolean {
  const role = readRole(data);
  if (NON_EMPLOYEE_ROLES.has(role)) {
    console.log("[Inventory Auth] Role bukan karyawan terbaca:", role);
    return false;
  }

  return readActiveFlag(data);
}

function readIsAdmin(data: Record<string, unknown>): boolean {
  if (typeof data.isSuperAdmin === "boolean" && data.isSuperAdmin) return true;
  if (typeof data.isAdmin === "boolean" && data.isAdmin) return true;
  return ADMIN_ROLES.has(readRole(data));
}

async function findByDocumentId(
  collectionName: string,
  uid: string
): Promise<EmployeeLookupResult | null> {
  console.log(`[Inventory Auth] Cek collection ${collectionName}: doc ID = uid`);

  try {
    const snap = await getDoc(doc(db, collectionName, uid));
    if (!snap.exists()) return null;

    return {
      collectionName,
      docId: snap.id,
      data: snap.data() as Record<string, unknown>,
    };
  } catch (error) {
    console.warn(`[Inventory Auth] Gagal cek ${collectionName}/${uid}:`, error);
    return null;
  }
}

async function findByField(
  collectionName: string,
  field: string,
  value: string
): Promise<EmployeeLookupResult | null> {
  if (!value) return null;

  console.log(`[Inventory Auth] Cek collection ${collectionName}: where ${field} ==`, value);

  try {
    const snap = await getDocs(
      query(collection(db, collectionName), where(field, "==", value), limit(1))
    );
    if (snap.empty) return null;

    const found = snap.docs[0];
    return {
      collectionName,
      docId: found.id,
      data: found.data() as Record<string, unknown>,
    };
  } catch (error) {
    console.warn(`[Inventory Auth] Gagal query ${collectionName} where ${field}:`, error);
    return null;
  }
}

async function findEmployeeRecord(firebaseUser: User): Promise<EmployeeLookupResult | null> {
  const uid = firebaseUser.uid;
  const email = firebaseUser.email || "";

  console.log("[Inventory Auth] UID login:", uid);
  console.log("[Inventory Auth] Email login:", email || "(kosong)");

  for (const collectionName of EMPLOYEE_COLLECTIONS) {
    const foundByDocId = await findByDocumentId(collectionName, uid);
    if (foundByDocId) {
      console.log(
        `[Inventory Auth] Data karyawan ditemukan di ${foundByDocId.collectionName}/${foundByDocId.docId}`
      );
      return foundByDocId;
    }

    for (const field of UID_LOOKUP_FIELDS) {
      const foundByUidField = await findByField(collectionName, field, uid);
      if (foundByUidField) {
        console.log(
          `[Inventory Auth] Data karyawan ditemukan di ${foundByUidField.collectionName}/${foundByUidField.docId}`
        );
        return foundByUidField;
      }
    }

    const foundByEmail = await findByField(collectionName, "email", email);
    if (foundByEmail) {
      console.log(
        `[Inventory Auth] Data karyawan ditemukan di ${foundByEmail.collectionName}/${foundByEmail.docId}`
      );
      return foundByEmail;
    }
  }

  console.log("[Inventory Auth] Data karyawan tidak ditemukan di semua collection fallback.");
  return null;
}

function buildEmployeeProfile(firebaseUser: User, result: EmployeeLookupResult): EmployeeProfile {
  const data = result.data;
  const status = readEmployeeStatus(data);
  const isEmployee = readIsEmployee(data);

  console.log("[Inventory Auth] Field status yang terbaca:", {
    field: status.field,
    value: status.value,
    isActive: status.isActive,
  });

  return {
    ...data,
    uid: firebaseUser.uid,
    name:
      readString(data, ["name", "fullName", "displayName", "employeeName", "nama", "namaLengkap"]) ||
      firebaseUser.displayName ||
      "",
    email: readString(data, ["email", "workEmail"]) || firebaseUser.email || "",
    isActive: isEmployee,
    isSuperAdmin: readIsAdmin(data),
    employeeProfileCollection: result.collectionName,
    employeeProfileDocId: result.docId,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setLoading(false);
        return;
      }
      try {
        const employeeRecord = await findEmployeeRecord(firebaseUser);
        if (employeeRecord) {
          setProfile(buildEmployeeProfile(firebaseUser, employeeRecord));
        } else {
          setProfile(null);
        }
      } catch (error) {
        console.warn("[Inventory Auth] Gagal validasi data karyawan:", error);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const isAuthorized = !!user && !!profile && profile.isActive;
  const isSuperAdmin = isAuthorized && !!profile?.isSuperAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthorized,
        isSuperAdmin,
        logout: () => signOut(auth),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
