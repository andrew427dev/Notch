/**
 * Notch 0.4.3 이하의 기록을 읽기만 한다. 새 앱은 이 저장소를 바꾸거나 지우지 않는다.
 * 파일 형식은 0.4.3의 exportBackup과 같아 0.4.3의 백업 화면에서 복원할 수 있다.
 */
const DB = 'golf-ledger';
const STORE = 'library';

/** 0.4.3을 계속 열 수 있는 고정 배포 주소 */
export const LEGACY_APP = 'https://ed4665a6.notch-ave.pages.dev/#/backup';

export interface LegacyRecords { rounds: number; presets: number; json: string }
/** null은 기록이 없다는 뜻이고, 'unreadable'은 있는지 없는지 또는 내용을 확인하지 못했다는 뜻이다. */
export type LegacyEntry = LegacyRecords | null | 'unreadable';
export interface LegacyLibrary {
  current: LegacyEntry;
  /** 0.4.3에서 전체 교체 복원을 하기 직전에 자동으로 보관한 기록 */
  beforeRestore: LegacyEntry;
}

function readStored(): Promise<{ current?: unknown; point?: unknown }> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB);
    let absent = false;
    // 이전 기록이 없는 기기에는 빈 저장소를 만들지 않는다.
    open.onupgradeneeded = () => { absent = true; open.transaction?.abort(); };
    open.onerror = () => { if (absent) resolve({}); else reject(open.error); };
    open.onsuccess = () => {
      const db = open.result;
      try {
        if (!db.objectStoreNames.contains(STORE)) { db.close(); resolve({}); return; }
        const tx = db.transaction(STORE);
        const current = tx.objectStore(STORE).get('current');
        const point = tx.objectStore(STORE).get('before-restore');
        tx.oncomplete = () => { db.close(); resolve({ current: current.result, point: point.result }); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}

function toEntry(data: unknown): LegacyEntry {
  if (data === undefined) return null;
  const { rounds, presets } = (data ?? {}) as { rounds?: unknown; presets?: unknown };
  if (!Array.isArray(rounds) || !Array.isArray(presets)) return 'unreadable';
  if (!rounds.length && !presets.length) return null;
  return { rounds: rounds.length, presets: presets.length, json: JSON.stringify({ format: DB, schemaVersion: 1, data }, null, 2) };
}

export async function readLegacyLibrary(): Promise<LegacyLibrary> {
  try {
    const { current, point } = await readStored();
    return {
      current: toEntry(current),
      beforeRestore: point === undefined ? null : toEntry((point as { data?: unknown } | null)?.data ?? null),
    };
  } catch { return { current: 'unreadable', beforeRestore: null }; }
}

export function downloadLegacy(records: LegacyRecords, kind: keyof LegacyLibrary) {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([records.json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `notch-0.4-${kind === 'current' ? 'backup' : 'before-restore'}-${day}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
