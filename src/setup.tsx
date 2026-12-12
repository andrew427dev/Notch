import {useLayoutEffect,useRef,useState} from 'react'
import {sameJson,type Library,type Saved} from './records'
import {defaults} from './engine'
import {playerLabels} from './result-share-data'
import {Btn,Field,Num,Row,games} from './fields'
import {removeSetupPlayer,nextPlayerName} from './ux-improvements'
import {setupErrors} from './ux'
import {editCourse,reviewCourse,type CourseDraft,type CourseEdit} from './edit-conflicts'
import {activeRuleNotes,gameSummary,eighteenReason} from './setup-summary'
import './setup-design.css'

export function CourseFields({holes,onChange}:{holes:Saved['holes'],onChange:(i:number,key:'par'|'si',value:number)=>void}){
  return <><p className="course-totals">전반 {holes.slice(0,9).reduce((sum,h)=>sum+(Number.isFinite(h.par)?h.par:0),0)}타{holes.length>9&&` · 후반 ${holes.slice(9).reduce((sum,h)=>sum+(Number.isFinite(h.par)?h.par:0),0)}타`}</p><div className="course-fields">{holes.map((h,i)=><div className="pair" key={i}>
    <div><Num label={`${i+1}번 파`} value={h.par} min={3} max={6} onChange={n=>onChange(i,'par',n)}/><div className="par-options">{[3,4,5,6].map(par=><button key={par} aria-label={`${i+1}번 홀 파 ${par}`} aria-pressed={h.par===par} onClick={()=>onChange(i,'par',par)}>{par}</button>)}</div></div>
    <Num label={`${i+1}번 난도`} value={h.si} min={1} max={holes.length} error={holes.some((v,j)=>j!==i&&v.si===h.si)?`${i+1}번 홀: 난도 ${h.si}이 중복됩니다.`:undefined} onChange={n=>onChange(i,'si',n)}/>
  </div>)}</div></>
}
export function Setup({round,db,update,resize,edit,start,creating,courseNotice}:{round:Saved,db:Library,update:(f:(r:Saved)=>void)=>void,resize:(n:number)=>void,edit:()=>void,start:()=>void,creating:boolean,courseNotice:string}){
  const errors=setupErrors(round)
  const names=playerLabels(round)
  const requires18=eighteenReason(round.rules)
  const summary=gameSummary(round.rules,names)
  const [ruleChange,setRuleChange]=useState('')
  const canReset=!sameJson(round.rules,defaults())
  function choosePreset(id:string){
    if(id==='@kept-version')return
    const preset=db.presets.find(p=>p.id===id&&!p.deleted)
    const version=preset?.revisions.at(-1)
    if(preset&&version){
      const reason=round.holes.length===9?eighteenReason(version.rules):''
      const seats=Math.min(8,Math.max(2,...version.rules.games.flatMap(g=>g.pair&&['match','nassau'].includes(g.type)?g.pair.map(i=>i+1):[])))
      const extra=seats-round.players.length
      if((reason||extra>0)&&!window.confirm([
        reason&&`${reason} 규칙을 적용하려면 18홀이 필요합니다.`,
        extra>0&&`대결 선수 ${extra}명을 추가합니다.`,
        reason?'현재 설정을 유지하고 후반 9홀을 추가할까요?':'선수를 추가하고 이 프리셋을 적용할까요?'
      ].filter(Boolean).join(' ')))return
      if(reason)resize(18)
      const players=[...round.players]
      while(players.length<seats)players.push({id:crypto.randomUUID(),name:nextPlayerName(players),handicap:0})
      update(d=>{
        d.rules=structuredClone(version.rules)
        d.preset={id:preset.id,version:version.version}
        if(extra>0)d.players=players
      })
      setRuleChange([reason&&`${reason} 규칙에 맞춰 18홀로 전환했습니다. 기존 파와 난도는 유지했습니다.`,extra>0&&`대결 선수 ${extra}명의 이름을 확인하세요.`].filter(Boolean).join(' '))
    }else if(!id){
      update(d=>{delete d.preset})
      setRuleChange('프리셋 연결을 해제했습니다. 현재 룰은 그대로 유지됩니다.')
    }
  }
  function resetRules(){
    update(d=>{d.rules=defaults();delete d.preset})
    setRuleChange('이번 라운드의 룰을 기본값으로 되돌렸습니다.')
  }
  const [attempted,attempt]=useState(0)
  const form=useRef<HTMLDivElement>(null)
  const notes=activeRuleNotes(round.rules)
  const selectedPreset=db.presets.find(p=>p.id===round.preset?.id)
  const keptVersion=!!round.preset&&(selectedPreset?.deleted||selectedPreset?.revisions.at(-1)?.version!==round.preset.version)
  const presetValue=keptVersion?'@kept-version':round.preset?.id??''
  useLayoutEffect(()=>{
    if(!attempted)return
    const first=form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if(first){for(let parent=first.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;first.focus()}
  },[attempted])
  function jump(id:string){const section=form.current?.querySelector<HTMLElement>('#'+id);section?.focus();section?.scrollIntoView({block:'start'})}
  const canRemove=(i:number)=>round.players.length>2&&!round.rules.games.some(g=>g.pair?.includes(i))
  const remove=(i:number)=>update(d=>{
    const next=removeSetupPlayer(d,i)
    d.players=next.players
    d.scores=next.scores
    d.rules=next.rules
    delete d.preset
  })
  return <div className="setup-flow" ref={form}>
    <p className="save-hint">설정 초안은 이 탭에 보관됩니다. 홈으로 이동해도 이어서 작성할 수 있습니다.</p>
    <section className="setup-overview" aria-label="시작 전 설정 요약"><h2>이번 라운드</h2><dl>
      <div><dt>코스</dt><dd>{round.title.trim()||'코스 이름 입력 필요'} · {round.environment==='screen'?'스크린':'필드'} · {round.holes.length}홀</dd></div>
      <div><dt>선수</dt><dd>{round.players.length}명 · {round.players.map((p,i)=>p.name.trim()?names[i]:`${i+1}번 이름 입력 필요`).join(' · ')}</dd></div>
      <div><dt>룰</dt><dd>{round.rules.games.length===1&&round.rules.games[0].type==='stroke'?`스트로크 · ${round.rules.basis==='gross'?'총타':'네트'} · 1타당 ${round.rules.games[0].unit} P`:`${round.rules.basis==='gross'?'총타':'네트'} · ${summary}`}</dd></div>
    </dl><div className="setup-jumps" aria-label="설정 항목 이동"><Btn onClick={()=>jump('setup-course')}>코스 확인</Btn><Btn onClick={()=>jump('setup-players')}>선수 확인</Btn><Btn onClick={()=>jump('setup-rules')}>룰 확인</Btn></div></section>
    <div className="setup-grid">
      <section className="form-panel setup-section" id="setup-course" tabIndex={-1} aria-labelledby="setup-course-title"><div className="setup-heading"><span aria-hidden="true">1</span><h2 id="setup-course-title">코스</h2></div>
        <fieldset className="segmented"><legend>라운드 환경</legend>{(['field','screen'] as const).map(env=><label key={env}><input type="radio" name="environment" checked={round.environment===env} onChange={()=>update(d=>{d.environment=env})}/>{env==='field'?'필드':'스크린'}</label>)}</fieldset>
        <Field label="코스 이름" error={attempted?errors.title:undefined}><input value={round.title} placeholder="예) 남서울 CC" maxLength={80} required onChange={e=>update(d=>{d.title=e.target.value})}/></Field>
        <Field label="날짜" error={attempted?errors.date:undefined}><input type="date" value={round.date} required onChange={e=>update(d=>{d.date=e.target.value})}/></Field>
        <Field label="홀 수" hint={requires18?`${requires18} 규칙은 18홀에서 사용할 수 있습니다.`:undefined}><select value={round.holes.length} onChange={e=>resize(+e.target.value)}><option disabled={!!requires18}>9</option><option>18</option></select></Field>
        <div className="course-summary"><strong>{round.holes.every(h=>h.par===4)?'현재 전 홀 PAR 4 · 기본 코스':`코스 파 합계 ${round.holes.reduce((s,h)=>s+(Number.isFinite(h.par)?h.par:0),0)}`}</strong><p>기본 E는 각 홀의 파로 저장됩니다. 실제 코스의 파와 난도를 확인하세요.</p></div>
        {courseNotice&&<p role="status">{courseNotice}</p>}
        <details open={!!attempted&&Object.keys(errors).some(k=>k.startsWith('par-')||k.startsWith('si-'))||undefined}><summary>홀별 파와 난도</summary><CourseFields holes={round.holes} onChange={(i,key,n)=>update(d=>{d.holes[i][key]=n})}/></details>
      </section>
      <section className="form-panel setup-section" id="setup-players" tabIndex={-1} aria-labelledby="setup-players-title"><div className="setup-heading"><span aria-hidden="true">2</span><h2 id="setup-players-title">참가 선수 {round.players.length}명</h2></div>
        {round.players.map((p,i)=><div className="setup-player" key={p.id}>
          <Field label={`${i+1}번 선수 이름`} error={attempted?errors['name-'+i]:undefined}><input value={p.name} maxLength={40} required onChange={e=>update(d=>{d.players[i].name=e.target.value})}/></Field>
          <button aria-label={`${p.name.trim()?names[i]:`${i+1}번 선수`} 제외`} disabled={!canRemove(i)} onClick={()=>remove(i)}>제외</button>
          <details className="player-handicap" open={round.rules.basis==='net'||p.handicap!==0||undefined}><summary>플레이 핸디 {p.handicap} · {round.rules.basis==='net'?'적용':'총타 계산에 미적용'}</summary><Num label={`${i+1}번 선수 플레이 핸디`} min={-108} max={108} value={p.handicap} onChange={n=>update(d=>{d.players[i].handicap=n})}/></details>
        </div>)}
        <div className="pair"><Btn disabled={round.players.length===8} onClick={()=>update(d=>{d.players.push({id:crypto.randomUUID(),name:nextPlayerName(d.players),handicap:0})})}>선수 추가</Btn><Btn disabled={!canRemove(round.players.length-1)} onClick={()=>remove(round.players.length-1)}>마지막 선수 제외</Btn></div>
        <p className="field-hint">대결에 지정한 선수는 룰 편집에서 대상을 바꾼 뒤 제외하세요. 다른 선수를 제외해도 기존 대결 상대·후핸디 배정은 유지됩니다.</p>
      </section>
      <section className="form-panel setup-section setup-rules" id="setup-rules" tabIndex={-1} aria-labelledby="setup-rules-title"><div className="setup-heading"><span aria-hidden="true">3</span><h2 id="setup-rules-title">적용할 룰</h2></div>
        <Field label="저장된 프리셋 적용" hint={round.preset?'‘이번 라운드 룰’을 선택하면 현재 설정을 유지한 채 프리셋 연결만 해제합니다.':undefined}>
          <select value={presetValue} onChange={e=>choosePreset(e.target.value)}><option value="">이번 라운드 룰</option>{keptVersion&&<option value="@kept-version">{selectedPreset?.name??'이전 프리셋'} · v{round.preset!.version} (현재 적용)</option>}{db.presets.filter(p=>!p.deleted).map(p=><option key={p.id} value={p.id}>{p.name} · v{p.revisions.at(-1)!.version}</option>)}</select></Field>
        {round.preset&&<p className="preset-version">{selectedPreset?.name??'이전 프리셋'} v{round.preset.version}의 룰을 적용합니다.{keptVersion?' 최신 버전으로 바꾸려면 목록에서 직접 선택하세요.':''}</p>}
        <div role="status" className="rule-change">{ruleChange}</div>
        {canReset&&<details className="rule-reset">
          <summary>기본 룰로 되돌리기</summary>
          <p>이번 라운드에 총타 스트로크 1타당 1 P만 적용합니다. 다른 게임과 추가 규칙은 해제되며 선수와 코스, 저장된 프리셋은 유지됩니다.</p>
          <Btn onClick={resetRules}>기본값 적용</Btn>
        </details>}
        <p>{round.rules.basis==='gross'?'총타 기준 · 플레이 핸디를 차감하지 않습니다.':'Net 기준 · 선수의 플레이 핸디를 홀 난도에 따라 차감합니다.'}</p><Row label="적용 게임" value={summary}/>
        <section className="active-rules" aria-label="적용 중인 추가 규칙"><h3>추가 규칙</h3>{notes.length?<ul>{notes.map((note,i)=><li key={i}>{note}</li>)}</ul>:<p>후핸디·배판·보너스·한도 없이 기본 게임으로 계산합니다.</p>}</section><Btn onClick={edit}>룰 편집</Btn>
        <p className="field-hint">기록은 현재 브라우저·이 주소에 저장됩니다. 기기를 옮길 때는 기록의 백업·복원을 사용하세요.</p>
      </section>
    </div>
    <div className="page-cta"><p className="start-review">{round.title.trim()||'코스 이름 입력 필요'} / {round.players.length}명 / {round.holes.length}홀 / {round.rules.games.map(g=>games[g.type]).join(' + ')} · {round.rules.basis==='gross'?'총타':'네트'}</p><Btn primary disabled={creating} onClick={()=>{attempt(n=>n+1);start()}}>{creating?'라운드 여는 중…':'라운드 시작'}</Btn></div>
  </div>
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
