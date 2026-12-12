import {quickReport,type Quick} from './quick-engine.ts'
import {correction,sameJson,type Library,type Saved} from './records.ts'

export const priceFields=[
  ['unit','1타당 금액','타수 차이 정산 없음'],
  ['birdie','버디 보너스','고정 보너스 없음'],
  ['near','니어리스트 보너스','니어리스트 지급 없음'],
  ['handicap','경기 후 핸디캡','핸디캡 사용 안 함']
] as const
export type QuickRates=Pick<Quick,typeof priceFields[number][0]>

export function parseQuickRate(text:string){
  const raw=text.trim()
  if(!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(raw))return NaN
  const value=Number(raw.replaceAll(',',''))
  return Number.isSafeInteger(value)&&value<=9_999_999?value:NaN
}

// A change to rates does not change the recorded strokes, so a positive
// handicap rate preserves the player's explicit decision to apply it.
export function previewQuickRates(round:Saved,rates:QuickRates){
  if(!round.quick)throw Error('간편 정산 라운드를 확인하세요.')
  const {unit,birdie,near,handicap}=rates
  const quick={...round.quick,unit,birdie,near,handicap,applied:round.quick.applied&&handicap>0}
  const report=quickReport({...round,quick})
  const changed=priceFields.some(([key])=>rates[key]!==round.quick![key])
  return {quick,report,changed}
}

// Called inside the same write transaction as the revision check. A preview
// never creates a record. Only a confirmed change to a final needs a child.
export function saveQuickRates(library:Library,expected:Saved,rates:QuickRates):Saved{
  const matches=library.rounds.filter(r=>r.id===expected.id)
  if(matches.length!==1||!sameJson(matches[0],expected))throw Error('기록이 바뀌었습니다. 최신 정산 결과에서 금액을 다시 확인하세요.')
  const original=matches[0]
  const {quick,changed}=previewQuickRates(original,rates)
  if(!changed)throw Error('변경할 금액을 입력하세요.')
  const target=original.final?correction(original):original
  target.quick=target===original?quick:structuredClone(quick)
  target.revision++
  if(target!==original)library.rounds.push(target)
  return target
}
