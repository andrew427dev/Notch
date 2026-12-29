/**
 * Notch 0.4.3 이하의 기록을 읽기만 한다. 새 앱은 이 저장소를 바꾸거나 지우지 않는다.
 * 파일 형식은 0.4.3의 exportBackup과 같아 0.4.3의 백업 화면에서 복원할 수 있다.
 */
const DB = 'golf-ledger';
const STORE = 'library';

/** 0.4.3을 계속 열 수 있는 고정 배포 주소 */
export const LEGACY_APP = 'https://ed4665a6.notch-ave.pages.dev/#/backup';

export interface LegacyRecords { rounds: number; presets: number; json: string }

function readCurrent(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB);
    // 이전 기록이 없는 기기에는 빈 저장소를 만들지 않는다.
    open.onupgradeneeded = () => open.transaction?.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(STORE)) { db.close(); resolve(undefined); return; }
      const request = db.transaction(STORE).objectStore(STORE).get('current');
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); reject(request.error); };
    };
  });
}

export async function readLegacyRecords(): Promise<LegacyRecords | null> {
  try {
    const data = await readCurrent() as { rounds?: unknown; presets?: unknown } | undefined;
    if (!data || !Array.isArray(data.rounds) || !Array.isArray(data.presets)) return null;
    if (!data.rounds.length && !data.presets.length) return null;
    return {
      rounds: data.rounds.length,
      presets: data.presets.length,
      json: JSON.stringify({ format: DB, schemaVersion: 1, data }, null, 2),
    };
  } catch { return null; }
}

export function downloadLegacy(records: LegacyRecords) {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([records.json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `notch-0.4-backup-${day}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
