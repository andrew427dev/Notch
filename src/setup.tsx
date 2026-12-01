import {useLayoutEffect,useRef,useState} from 'react'
import type {Library,Saved} from './records'
import {Btn,Field,Num,Row,games} from './fields'
import {removeSetupPlayer,nextPlayerName} from './ux-improvements'
import {setupErrors} from './ux'
import {editCourse,reviewCourse,type CourseDraft,type CourseEdit} from './edit-conflicts'

export function CourseFields({holes,onChange}:{holes:Saved['holes'],onChange:(i:number,key:'par'|'si',value:number)=>void}){
  return <><p className="course-totals">전반 {holes.slice(0,9).reduce((sum,h)=>sum+(Number.isFinite(h.par)?h.par:0),0)}타{holes.length>9&&` · 후반 ${holes.slice(9).reduce((sum,h)=>sum+(Number.isFinite(h.par)?h.par:0),0)}타`}</p><div className="course-fields">{holes.map((h,i)=><div className="pair" key={i}>
    <div><Num label={`${i+1}번 파`} value={h.par} min={3} max={6} onChange={n=>onChange(i,'par',n)}/><div className="par-options">{[3,4,5,6].map(par=><button key={par} aria-label={`${i+1}번 홀 파 ${par}`} aria-pressed={h.par===par} onClick={()=>onChange(i,'par',par)}>{par}</button>)}</div></div>
    <Num label={`${i+1}번 난도`} value={h.si} min={1} max={holes.length} error={holes.some((v,j)=>j!==i&&v.si===h.si)?`${i+1}번 홀: 난도 ${h.si}이 중복됩니다.`:undefined} onChange={n=>onChange(i,'si',n)}/>
  </div>)}</div></>
}
export function Setup({round,db,update,resize,edit,start,creating,courseNotice}:{round:Saved,db:Library,update:(f:(r:Saved)=>void)=>void,resize:(n:number)=>void,edit:()=>void,start:()=>void,creating:boolean,courseNotice:string}){
  const errors=setupErrors(round)
  const [attempted,attempt]=useState(false)
  const canRemove=(i:number)=>round.players.length>2&&!round.rules.games.some(g=>g.pair?.includes(i))
  const remove=(i:number)=>update(d=>{
    const next=removeSetupPlayer(d,i)
    d.players=next.players
    d.scores=next.scores
    d.rules=next.rules
    delete d.preset
  })
  return <>
    <p className="save-hint">설정 초안은 이 탭에 보관됩니다. 홈으로 이동해도 이어서 작성할 수 있습니다.</p>
    <div className="setup-grid">
      <section className="form-panel"><h2>어디서 플레이하나요?</h2>
        <fieldset className="segmented"><legend>라운드 환경</legend>{(['field','screen'] as const).map(env=><label key={env}><input type="radio" name="environment" checked={round.environment===env} onChange={()=>update(d=>{d.environment=env})}/>{env==='field'?'필드':'스크린'}</label>)}</fieldset>
        <Field label="코스 이름" error={attempted?errors.title:undefined}><input value={round.title} maxLength={80} required onChange={e=>update(d=>{d.title=e.target.value})}/></Field>
        <Field label="날짜" error={attempted?errors.date:undefined}><input type="date" value={round.date} required onChange={e=>update(d=>{d.date=e.target.value})}/></Field>
        <Field label="홀 수"><select value={round.holes.length} onChange={e=>resize(+e.target.value)}><option>9</option><option>18</option></select></Field>
        <div className="course-summary"><strong>{round.holes.every(h=>h.par===4)?'현재 전 홀 PAR 4 · 기본 코스':`코스 파 합계 ${round.holes.reduce((s,h)=>s+(Number.isFinite(h.par)?h.par:0),0)}`}</strong><p>기본 E는 각 홀의 파로 저장됩니다. 실제 코스의 파와 난도를 확인하세요.</p></div>
        {courseNotice&&<p role="status">{courseNotice}</p>}
        <details open={attempted&&Object.keys(errors).some(k=>k.startsWith('par-')||k.startsWith('si-'))||undefined}><summary>홀별 파와 난도</summary><CourseFields holes={round.holes} onChange={(i,key,n)=>update(d=>{d.holes[i][key]=n})}/></details>
      </section>
      <section className="form-panel"><h2>참가 선수 {round.players.length}명</h2>
        {round.players.map((p,i)=><div className="setup-player" key={p.id}>
          <Field label={`${i+1}번 선수 이름`} error={attempted?errors['name-'+i]:undefined}><input value={p.name} maxLength={40} required onChange={e=>update(d=>{d.players[i].name=e.target.value})}/></Field>
          <button aria-label={`${p.name||`${i+1}번 선수`} 제외`} disabled={!canRemove(i)} onClick={()=>remove(i)}>제외</button>
          <details className="player-handicap" open={round.rules.basis==='net'||p.handicap!==0||undefined}><summary>플레이 핸디 {p.handicap} · {round.rules.basis==='net'?'적용':'총타 계산에 미적용'}</summary><Num label={`${i+1}번 선수 플레이 핸디`} min={-108} max={108} value={p.handicap} onChange={n=>update(d=>{d.players[i].handicap=n})}/></details>
        </div>)}
        <div className="pair"><Btn disabled={round.players.length===8} onClick={()=>update(d=>{d.players.push({id:crypto.randomUUID(),name:nextPlayerName(d.players),handicap:0})})}>선수 추가</Btn><Btn disabled={!canRemove(round.players.length-1)} onClick={()=>remove(round.players.length-1)}>마지막 선수 제외</Btn></div>
        <p className="field-hint">대결에 지정한 선수는 룰 편집에서 대상을 바꾼 뒤 제외하세요. 다른 선수를 제외해도 기존 대결 상대·후핸디 배정은 유지됩니다.</p><h3>적용할 룰</h3><Field label="저장된 프리셋 적용"><select value={round.preset?.id??''} onChange={e=>{const p=db.presets.find(p=>p.id===e.target.value);update(d=>{if(p){d.rules=structuredClone(p.revisions.at(-1)!.rules);d.preset={id:p.id,version:p.revisions.at(-1)!.version}}else delete d.preset})}}><option value="">이번 라운드 룰</option>{db.presets.filter(p=>!p.deleted).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <p>{round.rules.basis==='gross'?'총타 기준 · 플레이 핸디를 차감하지 않습니다.':'Net 기준 · 선수의 플레이 핸디를 홀 난도에 따라 차감합니다.'}</p><Row label="적용 게임" value={round.rules.games.map(g=>games[g.type]).join(' + ')}/><Btn onClick={edit}>룰 편집</Btn>
        <p className="field-hint">기록은 현재 브라우저·이 주소에 저장됩니다. 기기를 옮길 때는 기록의 백업·복원을 사용하세요.</p>
      </section>
    </div>
    <div className="page-cta"><Btn primary disabled={creating} onClick={()=>{attempt(true);start()}}>{creating?'라운드 여는 중…':'라운드 시작'}</Btn></div>
  </>
}
export function CourseEditor({round,save,onDirty}:{round:Saved,onDirty:(dirty:boolean)=>void,save:(draft:CourseDraft)=>Promise<boolean>}){
  const [draft,setDraft]=useState<CourseDraft>(),[saving,setSaving]=useState(false)
  const saveLock=useRef(false)
  const {holes,conflicts,resized}=reviewCourse(round.holes,draft)
  const dirty=!!draft
  useLayoutEffect(()=>{onDirty(dirty);return()=>onDirty(false)},[dirty,onDirty])
  const invalid=Object.keys(setupErrors({...round,holes})).some(k=>k.startsWith('par-')||k.startsWith('si-'))

  function resolve(edit:CourseEdit,keepDraft:boolean){
    setDraft(old=>{
      if(!old)return
      const stored=round.holes[edit.index][edit.field]
      const edits=old.edits.flatMap(item=>{
        if(item.index!==edit.index || item.field!==edit.field)return [item]
        return keepDraft ? [{...item,base:stored}] : []
      })
      return edits.length?{...old,edits}:undefined
    })
  }
  async function saveDraft(){
    if(!draft||saveLock.current)return
    saveLock.current=true;setSaving(true)
    try{if(await save(draft))setDraft(undefined)}
    finally{saveLock.current=false;setSaving(false)}
  }
  return <details className="course-editor"><summary>코스 파·난도 수정</summary>
    <p>미확정 라운드의 코스를 수정합니다. 이미 저장한 총타는 유지하고 파 대비·핸디·게임 결과를 다시 계산합니다.</p>
    <fieldset disabled={saving}><CourseFields holes={holes} onChange={(i,key,n)=>setDraft(old=>editCourse(old,round.holes,i,key,n))}/>
    {resized?<p role="alert">다른 탭에서 홀 수가 바뀌었습니다. 코스 변경을 취소하고 최신 홀 구성을 확인하세요.</p>:conflicts.map(edit=>{
      const label=`${edit.index+1}번 홀 ${edit.field==='par'?'파':'난도'}`
      return <div key={edit.index+'-'+edit.field} role="group" aria-label={label+' 충돌'}>
        <p>{label} · 저장된 값 {round.holes[edit.index][edit.field]} · 내 입력 {Number.isNaN(edit.value)?'빈 값':edit.value}</p>
        <Btn onClick={()=>resolve(edit,false)}>저장된 값 사용</Btn>
        <Btn onClick={()=>resolve(edit,true)}>내 입력 유지</Btn>
      </div>
    })}
    <Btn disabled={!dirty||invalid||resized||conflicts.length>0} onClick={saveDraft}>코스 변경 저장</Btn>
    {dirty&&<Btn onClick={()=>setDraft(undefined)}>코스 변경 취소</Btn>}</fieldset>
  </details>
}
