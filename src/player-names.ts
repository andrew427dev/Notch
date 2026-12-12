/** Match names as they appear in a single-line scorecard, including imported Hangul. */
export function normalizedName(s:string):string {
  return s.replace(/[\u0000-\u001f\u007f]/g,' ').normalize('NFC').trim().replace(/\s+/gu,' ')
}
