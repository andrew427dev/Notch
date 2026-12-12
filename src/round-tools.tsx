import {useRef,useState,useId,useEffect,useLayoutEffect} from 'react'
import {allowance,calculate,type Rules} from './engine'
import {displayScore,grossFromText,type Notation} from './score'
import type {Saved} from './records'
import {playerLabels} from './result-share-data'
import {scoreLabel} from './quick-score'
import {scoreSubtotal,ruleSummary} from './ux-improvements'
import {eighteenReason,gameSummary} from './setup-summary'
import {readableReason} from './ux'
import {Field,Select,games} from './fields'

export const explanations = {
  stroke:['상대와의 타수 차이를 포인트로 계산합니다.','각 선수쌍의 보정 타수 차이에 타당 기준값과 그 홀의 배수를 곱합니다.'],
  skins:['홀에서 단독 최저타를 기록한 선수가 스킨을 얻습니다.','동점이면 선택한 이월·분배·소멸 방식을 적용합니다. 마지막 홀의 미결 스킨은 마지막 홀 설정을 따릅니다.'],
  match:['두 선수가 이긴 홀 수로 승부합니다.','남은 홀을 모두 이겨도 따라잡을 수 없거나 마지막 홀을 마치면 승자에게 기준 포인트를 부여합니다.'],
  nassau:['전반·후반·전체 라운드를 세 번의 승부로 계산합니다.','각 구간에서 두 선수의 타수 합 또는 홀 승차를 비교해 구간 기준 포인트를 부여합니다.'],
  stableford:['각 홀의 파 대비 성적으로 경기 포인트를 쌓습니다.','파는 2점, 버디는 3점, 보기는 1점입니다. 범위는 0~5점이고 선수 간 지급 없이 별도 집계합니다.']
} as const
export function RuleGuide({rules,expanded=false,context}:{rules:Rules;expanded?:boolean,context?:Pick<Saved,'players'|'holes'>}){
 const count=context?.players.length??Math.max(4,...rules.games.flatMap(g=>(g.pair??[]).map(s=>s+1)))
 const players=context?.players??Array.from({length:count},(_,i)=>({id:String(i),name:String.fromCharCode(65+i),handicap:0}))
 const names=playerLabels({players})
 const expand=context?.holes.length===9&&eighteenReason(rules)
 const holes=context&&!expand?context.holes:Array.from({length:18},(_,i)=>context?.holes[i]??{par:4,si:i+1})
 const scores=holes.map((hole,h)=>players.map((_,s)=>h===0?hole.par-1+s:hole.par))
 let example:string, first:ReturnType<typeof calculate>|undefined
 try{const result=calculate({holes,players,scores,rules});first=calculate({holes,players,scores:scores.map((row,h)=>h===0?row:row.map(()=>null)),rules});example=names.map((name,i)=>name+' '+result.totals[i]+' P').join(' · ')
 for(const pts of Object.values(result.stable))example+=' / 경기점수 '+pts.join(' · ')}catch(e){example=(e as Error).message}
 return <details open={expanded||undefined}><summary>룰 설명과 계산 예시</summary>{rules.games.map(g=><p key={g.id}><b>{games[g.type]}</b> · {explanations[g.type][1]}</p>)}
 <p>{rules.games.length===1&&rules.games[0].type==='stroke'?'스트로크 '+rules.games[0].unit+' P':gameSummary(rules,names)}</p>
 {expand&&<p>18홀 전환 예시입니다. 추가 홀은 파4로 가정합니다.</p>}
 <ul className="rule-summary">{ruleSummary(rules).map((text,i)=><li key={i}>{text}</li>)}</ul>
 <p>{context?'이번 라운드의 코스·선수 기준':'일반 프리셋 예시'} · {players.length}인 {holes.length}홀. 첫 홀은 {scores[0].join('·')}타, 이후는 전원 각 홀의 파로 가정합니다. 실제 결과가 아닙니다.</p><p><b>첫 홀 계산 흐름</b></p>{first?.audit[0]&&<p>{names.map((name,i)=>`${name}: 총타 ${scores[0][i]} → 보정 ${first!.audit[0].net[i]}`).join(' · ')}</p>}{first?.entries.map((e,i)=><p key={i}>{names[e.from]} → {names[e.to]} · {readableReason(e.reason,rules)} = {e.points} P</p>)}{first&&!first.entries.length&&<p>첫 홀에는 포인트 이동이 없습니다. 구간 승부·이월은 이후 홀 결과에 따라 정해집니다.</p>}<p>가정한 전체 라운드의 최종 결과</p><strong>{example}</strong></details>
}
export function ScoreTable({round}:{round:Saved}){
 const names=playerLabels(round)
 return <details className="score-table"><summary>전체 스코어카드 · {round.holes.length}홀</summary><div tabIndex={0} role="region" aria-label="홀별 총타 표"><table><thead><tr><th>선수</th>{round.holes.map((_,h)=><th key={h}>{h+1}</th>)}<th>합계</th></tr></thead><tbody>{round.players.map((p,s)=><tr key={p.id}><th>{names[s]}</th>{round.scores.map((row,h)=><td key={h}>{row[s]??'—'}</td>)}<td>{scoreSubtotal(round.scores,s)??'—'}{round.scores.some(row=>row[s]===null)&&<small>입력분</small>}</td></tr>)}</tbody></table></div></details>
}
type ScoreChange = number | null | ((current: number | null) => number | null)
type ScoreFailure = (reason: string) => void
type ScoreRowProps = {
  round: Saved
  hole: number
  seat: number
  notation: Notation
  appliedUndo?: Saved['events'][number]
  save: (value: number | null, onFailure: ScoreFailure) => Promise<boolean>
  change: (value: ScoreChange, prerequisite: Promise<boolean> | undefined, onFailure: ScoreFailure) => Promise<boolean>
  focusError: (input: HTMLInputElement) => void
  discardFailure: () => void
  error: (message: string) => void
}

export function ScoreRow({round, hole, seat, notation, appliedUndo, save, change, discardFailure, focusError, error}: ScoreRowProps) {
  const player = round.players[seat], courseHole = round.holes[hole], stored = round.scores[hole][seat]
  const name = playerLabels(round)[seat]
  const handicap = allowance(player.handicap, courseHole.si, round.holes.length)
  const currentContext = useRef({par:courseHole.par, handicap})
  currentContext.current = {par:courseHole.par, handicap}
  const inputContext = useRef(currentContext.current)
  const contextChanged = inputContext.current.par !== courseHole.par || inputContext.current.handicap !== handicap
  const display = (gross: number | null) => {
    const context = currentContext.current
    return displayScore(gross ?? context.par, notation, context.par, context.handicap)
  }
  const initial = display(stored)
  const [input, setInput] = useState(initial), [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false), [pendingSteps, setPendingSteps] = useState(0)
  const [validation, setValidation] = useState(''), id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingText = useRef<Promise<boolean> | undefined>(undefined)
  const pendingStep = useRef<{write:Promise<boolean>, target:number|null} | undefined>(undefined)
  const failedWrite = useRef(false)

  // The transaction resolves before React necessarily commits the row error.
  useLayoutEffect(() => {
    if (validation && !saving && !pendingSteps && inputRef.current) focusError(inputRef.current)
  }, [validation, saving, pendingSteps, focusError])

  useLayoutEffect(() => {
    // A conflict reloads the current library before the failed save resolves.
    // Keep the typed draft until the user can correct or retry it.
    if (pendingText.current || failedWrite.current) return
    if (dirty && !pendingStep.current) {
      markFailed(contextChanged
        ? '코스 또는 홀 핸디가 바뀌었습니다. 내 입력의 기준을 확인하세요.'
        : '저장된 타수가 바뀌었습니다. 내 입력과 저장된 값을 확인하세요.')
      return
    }
    inputContext.current = currentContext.current
    inputRef.current?.setCustomValidity('')
    setInput(initial)
    setDirty(false)
    setValidation('')
  }, [initial, stored, courseHole.par, handicap])

  // Only a successful undo requested in this tab discards this cell's draft.
  useEffect(() => {
    if (!appliedUndo) return
    failedWrite.current = false
    inputContext.current = currentContext.current
    setProblem('')
    setInput(initial)
    setDirty(false)
  }, [appliedUndo])

  function setProblem(message: string) {
    inputRef.current?.setCustomValidity(message)
    setValidation(message)
  }
  function markFailed(message: string) {
    failedWrite.current = true
    setProblem(message)
    setDirty(true)
  }
  function markWriteFailure(reason: string) {
    markFailed(['타수 저장에 실패했습니다.', reason, '내 입력과 저장된 값을 확인하세요.'].filter(Boolean).join(' '))
  }
  function keepStored() {
    failedWrite.current = false
    inputContext.current = currentContext.current
    setInput(initial)
    setDirty(false)
    setProblem('')
    discardFailure()
  }
  async function adjust(value: ScoreChange) {
    if (failedWrite.current || !inputRef.current?.validity.valid) return
    const previous = pendingStep.current
    const prerequisite = previous?.write ?? pendingText.current
    const base = previous ? previous.target : pendingText.current ? grossFromText(input, notation, inputContext.current.par, inputContext.current.handicap) : stored
    const target = typeof value === 'function' ? value(base) : value
    setPendingSteps(n => n + 1)
    // Queue immediately so a concurrent "next hole" waits for this step too.
    let failureReason = ''
    const write = change(value, prerequisite, reason => { failureReason = reason })
    pendingStep.current = {write, target}
    try {
      if (!await write && inputRef.current && (!prerequisite || await prerequisite)) {
        // A failed prerequisite already retained its draft. A failed step
        // retains the absolute value the player intended from the visible score.
        inputContext.current = currentContext.current
        setInput(display(target))
        markWriteFailure(failureReason)
      }
    } finally {
      if (pendingStep.current?.write === write) pendingStep.current = undefined
      setPendingSteps(n => n - 1)
    }
  }
  async function persist(element: HTMLInputElement, retry = false) {
    if (!dirty || pendingText.current || (failedWrite.current && !retry)) return
    let value: number | null
    // Explicit retry keeps the gross score intended before a course refresh.
    const context = inputContext.current
    try { value = grossFromText(input, notation, context.par, context.handicap) }
    catch (e) { setProblem((e as Error).message); return }
    if (value === stored && !failedWrite.current) { keepStored(); return }
    setProblem('')
    error('')
    setSaving(true)
    let failureReason = ''
    const write = save(value, reason => { failureReason = reason })
    pendingText.current = write
    try {
      const ok = await write
      if (!element.isConnected) return
      if (ok) {
        failedWrite.current = false
        inputContext.current = currentContext.current
        setInput(display(value))
        setDirty(false)
      } else {
        markWriteFailure(failureReason)
      }
    } finally {
      pendingText.current = undefined
      if (element.isConnected) setSaving(false)
    }
  }
  const state = validation ? 'error' : saving || pendingSteps ? 'saving' : dirty ? 'editing' : stored === null ? 'empty' : 'saved'
  const emptyLabel = notation === 'relative' ? 'E · 저장 전' : '미입력 · 저장 시 총타 ' + courseHole.par + (notation === 'net' ? ' / Net ' + initial : '')
  const status = validation ? '입력 확인 필요' : saving || pendingSteps ? '저장 중…' : dirty ? '편집 중 · 아직 저장되지 않음'
    : stored === null ? emptyLabel : (stored === courseHole.par ? '파 E' : (stored < courseHole.par ? '언더파 ' : '오버파 +') + (stored - courseHole.par)) + ' · 저장됨'
  // Always describe the actual gross score, even when Net or +/- is displayed.
  // No made shot is implied by the initial E, a blank field or an invalid draft.
  let gross = stored
  if (validation) gross = null
  else if (pendingStep.current) gross = pendingStep.current.target
  else if (dirty) {
    try { gross = grossFromText(input, notation, inputContext.current.par, inputContext.current.handicap) }
    catch { gross = null }
  }
  return <div className="stepper score-row" data-state={state}>
    <span className="score-name">
      <span className="score-identity"><b>{name}</b>
        {gross!==null&&<span id={id+'-label'} className="score-kind">{scoreLabel(courseHole.par,gross)} {gross}타</span>}
      </span>
      <small role="status">{status}</small>
      <button className="par-shortcut" disabled={!!validation} aria-label={name+' 파로 입력'} onClick={()=>adjust(courseHole.par)}>파로</button></span>
    <button disabled={!!validation} aria-label={name+' 한 타 줄이기'} onClick={()=>adjust(n=>Math.max(1,(n??courseHole.par)-1))}>−</button>
    <span className="score-input-wrap"><input ref={inputRef} data-score-input data-dirty={dirty||saving||pendingSteps?'true':undefined}
      aria-label={name+' 타수'} aria-invalid={!!validation||undefined}
      aria-describedby={[stored===null?'score-default-help':'',id+'-context',gross!==null?id+'-label':'',validation?id+'-error':'',failedWrite.current?id+'-saved':''].filter(Boolean).join(' ')}
      disabled={saving||pendingSteps>0} value={input} type={notation==='gross'?'number':'text'} inputMode={notation==='gross'?'numeric':'text'}
      onChange={e=>{
        failedWrite.current=false
        inputContext.current=currentContext.current
        setInput(e.target.value);setDirty(true)
        try {grossFromText(e.target.value,notation,courseHole.par,handicap);setProblem('')}
        catch(err){setProblem((err as Error).message)}
      }}
      onBlur={e=>{void persist(e.currentTarget)}}
      onFocus={e=>e.currentTarget.select()}
      onKeyDown={e=>{
        if(e.key!=='Enter')return
        e.preventDefault()
        if(!e.currentTarget.validity.valid){error(e.currentTarget.validationMessage);return}
        e.currentTarget.blur()
      }}/>
      <span className="sr-only" id={id+'-context'}>{hole+1}번 홀, 파 {courseHole.par}</span></span>
    <button disabled={!!validation} aria-label={name+' 한 타 늘리기'} onClick={()=>adjust(n=>Math.min(99,(n??courseHole.par)+1))}>+</button>
    {validation&&<small className="field-error score-error" id={id+'-error'}>{validation}</small>}
    {failedWrite.current&&<div className="score-conflict">
      {contextChanged&&<p>내 입력 기준은 파 {inputContext.current.par} · 홀 핸디 {inputContext.current.handicap}입니다. 다시 저장하면 입력 당시 총타를 사용합니다. 입력을 고치면 현재 기준으로 계산합니다.</p>}
      <p id={id+'-saved'}>보관함에 저장된 총타 {stored===null?'미입력':stored+'타'} · 내 입력 {input||'미입력'} (미저장)</p>
      <div><button type="button" disabled={saving||pendingSteps>0} onClick={()=>{if(inputRef.current)void persist(inputRef.current,true)}}>내 입력 다시 저장</button>
      <button type="button" disabled={saving||pendingSteps>0} onClick={keepStored}>저장된 값 사용</button></div>
    </div>}
  </div>
}
export function NotationSelect({value,set}:{value:Notation,set:(v:Notation)=>void}){
 return <Select label="점수 표기" value={value} options={{gross:'총타 · Gross',net:'네트 · Net',relative:'파 대비 · E, +1, −1'}} onChange={set}/>
}
export type Assist={mulligans:number,gimme:boolean,autoHoleOut:boolean}
export function AssistPanel({round,hole,update}:{round:Saved,hole:number,update:(key:string,data:Partial<Assist>)=>Promise<boolean>}){
 const names=playerLabels(round)
 return <details><summary>스크린 보조 기록</summary><p>기기에서 최종 표시한 타수를 입력하세요. 보조 기록은 타수를 다시 조정하지 않습니다.</p>{round.players.map((p,s)=>{const key=hole+'-'+s,a=round.assists?.[key];return <fieldset key={p.id}><legend>{names[s]}</legend><Field label="멀리건 횟수"><input type="number" value={a?.mulligans??0} min={0} max={99} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<=99)update(key,{mulligans:n})}}/></Field>{(['gimme','autoHoleOut'] as const).map((k,i)=><label key={k}><input type="checkbox" key={key+'-'+String(a?.[k]??false)} defaultChecked={a?.[k]??false} onChange={async e=>{const input=e.currentTarget,desired=input.checked;input.disabled=true;try{if(!await update(key,{[k]:desired}))input.checked=!desired}finally{input.disabled=false}}}/>{['기브미','자동 홀아웃'][i]}</label>)}</fieldset>})}</details>
}
