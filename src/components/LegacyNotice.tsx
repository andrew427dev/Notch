import { useEffect, useState } from 'react';
import { downloadLegacy, LEGACY_APP, readLegacyRecords, type LegacyRecords } from '@/lib/legacy';

/** 이전 Notch 기록이 남아 있는 기기에만 보이는 안내 */
export function LegacyNotice() {
  const [records, setRecords] = useState<LegacyRecords | null>(null);
  useEffect(() => {
    let active = true;
    void readLegacyRecords().then(found => { if (active) setRecords(found); });
    return () => { active = false; };
  }, []);
  if (!records) return null;
  const counts = [records.rounds && `경기 ${records.rounds}개`, records.presets && `프리셋 ${records.presets}개`].filter(Boolean).join(', ');
  return (
    <section aria-labelledby="legacy-title" className="mt-3 rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
      <h2 id="legacy-title" className="text-sm font-bold text-turf-800">이전 Notch 기록 · {counts}</h2>
      <p className="mt-1 text-xs leading-relaxed text-turf-700">
        새 버전에서는 이전 기록을 열 수 없습니다. 기록은 이 기기에 그대로 있으니 파일로 보관해 두세요. 받은 파일은 이전 버전(0.4.3)에서 복원할 수 있습니다.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => downloadLegacy(records)}
          className="min-h-11 rounded-xl bg-turf-600 px-2 text-sm font-bold text-ivory-50">이전 기록 내려받기</button>
        <a href={LEGACY_APP} target="_blank" rel="noreferrer"
          className="flex min-h-11 items-center justify-center rounded-xl border-2 border-turf-900/15 bg-white px-2 text-sm font-bold text-turf-800">이전 버전 열기</a>
      </div>
    </section>
  );
}
