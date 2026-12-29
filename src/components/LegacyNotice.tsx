import { useEffect, useState } from 'react';
import { downloadLegacy, LEGACY_APP, readLegacyLibrary, type LegacyLibrary, type LegacyRecords } from '@/lib/legacy';

const counts = (records: LegacyRecords) =>
  [records.rounds && `경기 ${records.rounds}개`, records.presets && `프리셋 ${records.presets}개`].filter(Boolean).join(', ');

/** 이전 Notch 기록이 남아 있거나 확인하지 못한 기기에만 보이는 안내 */
export function LegacyNotice() {
  const [library, setLibrary] = useState<LegacyLibrary | null>(null);
  useEffect(() => {
    let active = true;
    void readLegacyLibrary().then(found => { if (active) setLibrary(found); });
    return () => { active = false; };
  }, []);
  if (!library) return null;

  const { current, beforeRestore } = library;
  const failed = current === 'unreadable' || beforeRestore === 'unreadable';
  const saved = current !== 'unreadable' ? current : null;
  const point = beforeRestore !== 'unreadable' ? beforeRestore : null;
  if (!failed && !saved && !point) return null;

  const reload = async () => {
    const latest = await readLegacyLibrary();
    setLibrary(latest);
    return latest;
  };
  // 이전 버전 탭에서 기록을 더 저장했을 수 있으므로 누를 때마다 다시 읽는다.
  const save = async (kind: keyof LegacyLibrary) => {
    const latest = (await reload())[kind];
    if (latest && latest !== 'unreadable') downloadLegacy(latest, kind);
  };

  return (
    <section aria-labelledby="legacy-title" className="mt-3 rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
      <h2 id="legacy-title" className="text-sm font-bold text-turf-800">이전 Notch 기록{saved && ` · ${counts(saved)}`}</h2>
      {failed && (
        <div role="alert" className="mt-2 rounded-lg bg-clay-500/10 px-2.5 py-1.5 text-xs font-semibold leading-relaxed text-clay-600">
          {current === 'unreadable' ? '이전 기록' : '복원 전 보관본'}을 읽지 못했습니다. 새 버전은 이전 기록을 바꾸거나 지우지 않습니다. 이 사이트의 데이터를 지우지 말고, 다른 Notch 탭을 닫은 뒤 다시 시도하세요.
          <button type="button" onClick={() => void reload()}
            className="mt-1.5 block min-h-11 w-full rounded-xl border-2 border-clay-600/40 bg-white px-2 text-sm font-bold text-clay-600">다시 시도</button>
        </div>
      )}
      {(saved || point) && <>
        <p className="mt-1 text-xs leading-relaxed text-turf-700">
          새 버전에서는 이전 기록을 열 수 없습니다. 기록은 이 기기에 그대로 있으니 파일로 보관해 두세요. 받은 파일은 이전 버전(0.4.3)에서 복원할 수 있습니다.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {saved && <button type="button" onClick={() => void save('current')}
            className="min-h-11 rounded-xl bg-turf-600 px-2 text-sm font-bold text-ivory-50">이전 기록 내려받기</button>}
          <a href={LEGACY_APP} target="_blank" rel="noreferrer"
            className={`flex min-h-11 items-center justify-center rounded-xl border-2 border-turf-900/15 bg-white px-2 text-sm font-bold text-turf-800${saved ? '' : ' order-last col-span-2'}`}>이전 버전 열기</a>
          {point && <button type="button" onClick={() => void save('beforeRestore')}
            className="col-span-2 min-h-11 rounded-xl border-2 border-turf-900/15 bg-white px-2 text-sm font-bold text-turf-800">복원 전 보관본 내려받기</button>}
        </div>
        {point && <p className="mt-1.5 text-xs leading-relaxed text-turf-700">복원 전 보관본은 이전 버전에서 복원하기 직전의 기록입니다 · {counts(point)}</p>}
      </>}
    </section>
  );
}
