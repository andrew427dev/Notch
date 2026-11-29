import {useRef,useState,useId,useEffect} from 'react'
import {allowance,calculate,type Rules} from './engine'
import {displayScore,grossFromText,type Notation} from './score'
import type {Saved} from './records'
import {scoreSubtotal,ruleSummary} from './ux-improvements'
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
 const holes=context?.holes??Array.from({length:18},(_,i)=>({par:4,si:i+1}))
 const scores=holes.map((hole,h)=>players.map((_,s)=>h===0?hole.par-1+s:hole.par))
 let example:string, first:ReturnType<typeof calculate>|undefined
 try{const result=calculate({holes,players,scores,rules});first=calculate({holes,players,scores:scores.map((row,h)=>h===0?row:row.map(()=>null)),rules});example=players.map((p,i)=>p.name+' '+result.totals[i]+' P').join(' · ')
 for(const pts of Object.values(result.stable))example+=' / 경기점수 '+pts.join(' · ')}catch(e){example=(e as Error).message}
 return <details open={expanded||undefined}><summary>룰 설명과 계산 예시</summary>{rules.games.map(g=><p key={g.id}><b>{games[g.type]}</b> · {explanations[g.type][1]}</p>)}
 <p>{rules.games.map(g=>games[g.type]+' '+(g.type==='nassau'?g.segments?.join('/')+' P':g.type==='stableford'?'경기 점수':g.unit+' P')).join(' · ')}</p>
 <ul className="rule-summary">{ruleSummary(rules).map((text,i)=><li key={i}>{text}</li>)}</ul>
 <p>{context?'이번 라운드의 코스·선수 기준':'일반 프리셋 예시'} · {players.length}인 {holes.length}홀. 첫 홀은 {scores[0].join('·')}타, 이후는 전원 각 홀의 파로 가정합니다. 실제 결과가 아닙니다.</p><p><b>첫 홀 계산 흐름</b></p>{first?.audit[0]&&<p>{players.map((p,i)=>`${p.name}: 총타 ${scores[0][i]} → 보정 ${first!.audit[0].net[i]}`).join(' · ')}</p>}{first?.entries.map((e,i)=><p key={i}>{players[e.from].name} → {players[e.to].name} · {readableReason(e.reason,rules)} = {e.points} P</p>)}{first&&!first.entries.length&&<p>첫 홀에는 포인트 이동이 없습니다. 구간 승부·이월은 이후 홀 결과에 따라 정해집니다.</p>}<p>가정한 전체 라운드의 최종 결과</p><strong>{example}</strong></details>
}
export function ScoreTable({round}:{round:Saved}){
 return <details className="score-table"><summary>전체 스코어카드 · {round.holes.length}홀</summary><div tabIndex={0} role="region" aria-label="홀별 총타 표"><table><thead><tr><th>선수</th>{round.holes.map((_,h)=><th key={h}>{h+1}</th>)}<th>합계</th></tr></thead><tbody>{round.players.map((p,s)=><tr key={p.id}><th>{p.name}</th>{round.scores.map((row,h)=><td key={h}>{row[s]??'—'}</td>)}<td>{scoreSubtotal(round.scores,s)??'—'}{round.scores.some(row=>row[s]===null)&&<small>입력분</small>}</td></tr>)}</tbody></table></div></details>
}
export function ScoreRow({round,hole,seat,notation,save,change,error}:{round:Saved,hole:number,seat:number,notation:Notation,save:(v:number|null)=>Promise<boolean>,change:(v:number|null|((v:number|null)=>number|null))=>Promise<boolean>,error:(v:string)=>void}){
 const p=round.players[seat],h=round.holes[hole],v=round.scores[hole][seat],hc=allowance(p.handicap,h.si,round.holes.length)
 const initial=displayScore(v??h.par,notation,h.par,hc),[input,setInput]=useState(initial),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[pendingSteps,setPendingSteps]=useState(0)
 const inputRef=useRef<HTMLInputElement>(null),generation=useRef(0),saveFailed=useRef(false),id=useId(),[validation,setValidation]=useState('')
 useEffect(()=>{inputRef.current?.setCustomValidity('');setInput(initial);setDirty(false);setValidation('');saveFailed.current=false},[initial,v])
 async function adjust(value:number|null|((v:number|null)=>number|null)){setPendingSteps(n=>n+1);try{const ok=await change(value);if(!ok&&inputRef.current){saveFailed.current=true;const message='타수 저장에 실패했습니다. 기존 값을 확인하고 다시 입력하세요.';inputRef.current.setCustomValidity(message);setValidation(message);setDirty(true)}}finally{setPendingSteps(n=>n-1)}}
 const state=validation?'error':saving||pendingSteps>0?'saving':dirty?'editing':v===null?'empty':'saved'
 const status=validation?'입력 확인 필요':saving||pendingSteps>0?'저장 중…':dirty?'편집 중 · 아직 저장되지 않음':v===null?'E · 저장 전':`${v===h.par?'파 E':(v<h.par?'언더파 ':'오버파 ')+(v>h.par?'+':'')+(v-h.par)} · 저장됨`
 return <div className="stepper score-row" data-state={state}><span className="score-name"><b>{p.name}</b><small role="status">{status}</small><button className="par-shortcut" disabled={!!validation} aria-label={p.name+' 파로 입력'} onClick={()=>adjust(h.par)}>파로</button></span><button disabled={!!validation} aria-label={p.name+' 한 타 줄이기'} onClick={()=>adjust(n=>Math.max(1,(n??h.par)-1))}>−</button><span className="score-input-wrap"><input ref={inputRef} data-score-input data-dirty={dirty||saving||pendingSteps>0?'true':undefined} aria-label={p.name+' 타수'} aria-invalid={!!validation||undefined} aria-describedby={[v===null?'score-default-help':'',id+'-context',validation?id+'-error':''].filter(Boolean).join(' ')} disabled={saving||pendingSteps>0} value={input} type={notation==='gross'?'number':'text'} inputMode={notation==='gross'?'numeric':'text'} onChange={e=>{
   generation.current++;saveFailed.current=false;setInput(e.target.value);setDirty(true)
   try{grossFromText(e.target.value,notation,h.par,hc);e.target.setCustomValidity('');setValidation('')}
   catch(err){e.target.setCustomValidity((err as Error).message);setValidation((err as Error).message)}
 }} onBlur={async e=>{
   // Validation can focus the field; blurring it again must not retry a failed
   // save until the user explicitly changes the draft.
   if(!dirty||saving||saveFailed.current)return
   const element=e.currentTarget,attempt=++generation.current
   try{
     const value=grossFromText(input,notation,h.par,hc)
     element.setCustomValidity('');error('')
     if(value===v){setInput(initial);setDirty(false);return}
     setSaving(true)
     const saved=await save(value)
     // A later edit or a remounted cell owns its own draft and validity.
     if(attempt!==generation.current||!element.isConnected)return
     if(saved){setInput(displayScore(value??h.par,notation,h.par,hc));setDirty(false)}
     else{
       saveFailed.current=true
       element.setCustomValidity('타수 저장에 실패했습니다. 타수를 다시 입력해 저장한 뒤 이동하세요.');setValidation(element.validationMessage)
       setDirty(true)
     }
   }catch(err){
     if(attempt!==generation.current||!element.isConnected)return
     const message=(err as Error).message
     saveFailed.current=true
     element.setCustomValidity(message);setValidation(message)
     // Keep validation in the row. A new page-level alert on blur moves the
     // pending pointer target (for example Undo) before its click can fire.
   }finally{if(element.isConnected)setSaving(false)}
 }} onFocus={e=>e.currentTarget.select()} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/><span className="sr-only" id={id+'-context'}>{hole+1}번 홀, 파 {h.par}</span></span><button disabled={!!validation} aria-label={p.name+' 한 타 늘리기'} onClick={()=>adjust(n=>Math.min(99,(n??h.par)+1))}>+</button>{validation&&<small className="field-error score-error" id={id+'-error'}>{validation}</small>}</div>
}
export function NotationSelect({value,set}:{value:Notation,set:(v:Notation)=>void}){
 return <Select label="점수 표기" value={value} options={{gross:'총타 · Gross',net:'네트 · Net',relative:'파 대비 · E, +1, −1'}} onChange={set}/>
}
export type Assist={mulligans:number,gimme:boolean,autoHoleOut:boolean}
export function AssistPanel({round,hole,update}:{round:Saved,hole:number,update:(key:string,data:Partial<Assist>)=>Promise<boolean>}){
 return <details><summary>스크린 보조 기록</summary><p>기기에서 최종 표시한 타수를 입력하세요. 보조 기록은 타수를 다시 조정하지 않습니다.</p>{round.players.map((p,s)=>{const key=hole+'-'+s,a=round.assists?.[key];return <fieldset key={p.id}><legend>{p.name}</legend><Field label="멀리건 횟수"><input type="number" value={a?.mulligans??0} min={0} max={99} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<=99)update(key,{mulligans:n})}}/></Field>{(['gimme','autoHoleOut'] as const).map((k,i)=><label key={k}><input type="checkbox" key={key+'-'+String(a?.[k]??false)} defaultChecked={a?.[k]??false} onChange={async e=>{const input=e.currentTarget,desired=input.checked;input.disabled=true;try{if(!await update(key,{[k]:desired}))input.checked=!desired}finally{input.disabled=false}}}/>{['기브미','자동 홀아웃'][i]}</label>)}</fieldset>})}</details>
}
