import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getServices } from './firebase';
import type { EntityType, Sensitivity } from './pii';
import type { PrivacyMode, Route } from './policy';
import type { TaskId } from './tasks';

/**
 * Privacy receipts: an auditable record of where each request ran and what
 * was protected. A receipt NEVER contains document text, only metadata.
 * Stored in Firestore under users/{uid}/receipts (owner-only security rules)
 * and mirrored locally so the ledger also works offline.
 */
export interface Receipt {
  id: string;
  createdAt: number;
  task: TaskId;
  taskLabel: string;
  route: Route;
  source: 'on_device' | 'in_cloud';
  mode: PrivacyMode;
  sensitivity: Sensitivity;
  protectedCounts: Partial<Record<EntityType, number>>;
  /** How many values were replaced before anything left the device. */
  maskedValues: number;
  charsIn: number;
  ms: number;
  usedImage: boolean;
  synced?: boolean;
}

const LOCAL_KEY = 'kinga.receipts.v1';

export function loadLocalReceipts(): Receipt[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Receipt[];
  } catch {
    return [];
  }
}

function saveLocal(list: Receipt[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    /* storage may be unavailable (private mode): the ledger stays in memory */
  }
}

export async function recordReceipt(uid: string | null, receipt: Omit<Receipt, 'id' | 'synced'>): Promise<Receipt> {
  const local: Receipt = { ...receipt, id: crypto.randomUUID(), synced: false };
  const s = getServices();
  if (uid && s) {
    try {
      const ref = await addDoc(collection(s.db, 'users', uid, 'receipts'), {
        ...receipt,
        createdAt: serverTimestamp(),
      });
      local.id = ref.id;
      local.synced = true;
    } catch (err) {
      console.warn('[kinga] Could not sync receipt to Firestore', err);
    }
  }
  saveLocal([local, ...loadLocalReceipts().filter((r) => r.id !== local.id)]);
  return local;
}

/** Live view of the signed-in user's synced receipts. */
export function watchReceipts(uid: string, cb: (list: Receipt[]) => void): () => void {
  const s = getServices();
  if (!s) return () => {};
  const q = query(collection(s.db, 'users', uid, 'receipts'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
          return { ...(data as Receipt), id: d.id, createdAt: ts, synced: true };
        }),
      );
    },
    (err) => console.warn('[kinga] Receipt listener error', err),
  );
}

export function clearLocalReceipts() {
  saveLocal([]);
}
