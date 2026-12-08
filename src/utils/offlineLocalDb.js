const DB_NAME = "beam_dev_south_offline_db";
const DB_VERSION = 1;
const STORE_QUEUE = "offline_queue";
const STORE_LOOKUP = "lookup_cache";

function openLocalDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const qStore = db.createObjectStore(STORE_QUEUE, { keyPath: "clientOfflineId" });
        qStore.createIndex("ownerUserId", "ownerUserId", { unique: false });
        qStore.createIndex("module", "module", { unique: false });
        qStore.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LOOKUP)) {
        db.createObjectStore(STORE_LOOKUP, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function awaitTx(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
  });
}

export function generateOfflineId(moduleKey) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${moduleKey}_${crypto.randomUUID()}`;
  }
  return `${moduleKey}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function fileToSerializedAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        __offlineFile: true,
        name: file.name || `photo_${Date.now()}.jpg`,
        type: file.type || "image/jpeg",
        size: file.size || 0,
        dataUrl: reader.result,
      });
    reader.onerror = () => reject(reader.error || new Error("Failed to read file for offline storage"));
    reader.readAsDataURL(file);
  });
}

export function serializedAttachmentToFile(item) {
  if (!item?.dataUrl) return null;
  const parts = String(item.dataUrl).split(",");
  if (parts.length < 2) return null;
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = item.type || (mimeMatch ? mimeMatch[1] : "image/jpeg");
  const binary = atob(parts[1]);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    arr[i] = binary.charCodeAt(i);
  }
  if (typeof File !== "undefined") {
    return new File([arr], item.name || "offline_upload.jpg", { type: mime });
  }
  return new Blob([arr], { type: mime });
}

export async function enqueueOfflineSubmission({ module, title, ownerUserId, ownerUserName, ownerRole, payload }) {
  const db = await openLocalDb();
  const clientOfflineId = payload?.clientOfflineId || generateOfflineId(module);
  const hasOwnerId = ownerUserId !== undefined && ownerUserId !== null && ownerUserId !== "" && !isNaN(Number(ownerUserId));
  const record = {
    clientOfflineId,
    module,
    title: title || module,
    ownerUserId: hasOwnerId ? Number(ownerUserId) : null,
    ownerUserName: ownerUserName || "User",
    ownerRole: ownerRole || "DEPARTMENT",
    payload: { ...payload, clientOfflineId },
    syncState: "PENDING_SYNC",
    lastError: null,
    createdAt: new Date().toISOString(),
  };

  const tx = db.transaction(STORE_QUEUE, "readwrite");
  tx.objectStore(STORE_QUEUE).put(record);
  await awaitTx(tx);
  db.close();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("beam-offline-queue-changed"));
  }
  return record;
}

export async function getPendingOfflineSubmissions(ownerUserId = null) {
  try {
    const db = await openLocalDb();
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const req = tx.objectStore(STORE_QUEUE).getAll();
    const rows = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const sorted = rows.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    if (ownerUserId === null || ownerUserId === undefined || ownerUserId === "") return sorted;
    return sorted.filter((r) => r.ownerUserId === null || r.ownerUserId === undefined || Number(r.ownerUserId) === Number(ownerUserId));
  } catch {
    return [];
  }
}

export async function removeOfflineSubmission(clientOfflineId) {
  const db = await openLocalDb();
  const tx = db.transaction(STORE_QUEUE, "readwrite");
  tx.objectStore(STORE_QUEUE).delete(clientOfflineId);
  await awaitTx(tx);
  db.close();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("beam-offline-queue-changed"));
  }
}

export async function markOfflineSubmissionFailed(clientOfflineId, errorMsg) {
  const db = await openLocalDb();
  const tx = db.transaction(STORE_QUEUE, "readwrite");
  const store = tx.objectStore(STORE_QUEUE);
  const existing = await new Promise((resolve) => {
    const r = store.get(clientOfflineId);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => resolve(null);
  });
  if (existing) {
    existing.syncState = "SYNC_FAILED";
    existing.lastError = String(errorMsg || "Sync failed");
    store.put(existing);
  }
  await awaitTx(tx);
  db.close();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("beam-offline-queue-changed"));
  }
}

export async function cacheLookupEntries(entries = []) {
  const valid = (entries || []).filter((e) => e && e.key);
  if (valid.length === 0) return;
  try {
    const db = await openLocalDb();
    const tx = db.transaction(STORE_LOOKUP, "readwrite");
    const store = tx.objectStore(STORE_LOOKUP);
    const updatedAt = new Date().toISOString();
    for (const { key, value } of valid) {
      store.put({ key, value, updatedAt });
    }
    await awaitTx(tx);
    db.close();
  } catch {
    // Non-critical cache failure
  }
}

export async function cacheLookupData(key, value) {
  return cacheLookupEntries([{ key, value }]);
}

export async function getCachedLookupData(key, fallback = null) {
  try {
    const db = await openLocalDb();
    const tx = db.transaction(STORE_LOOKUP, "readonly");
    const req = tx.objectStore(STORE_LOOKUP).get(key);
    const row = await new Promise((resolve) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return row?.value ?? fallback;
  } catch {
    return fallback;
  }
}
