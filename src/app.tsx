import {useEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {defaults,calculate,matchProgress,validateRules,ENGINE,type Rules,type GameType} from './engine'
import {empty,finalize,correction,parseBackup,mergeBackup,savePreset,exportBackup,presetFile,setScore,setConcession,type Library,type Saved,type Preset} from './records'
import {read,write,download} from './storage'
import {Builder,template} from './builder'
import {Btn,Field,Hero,Num,Row,games} from './fields'
import {ScoreInput,ScoreTable,NotationSelect,AssistPanel,explanations,RuleGuide} from './round-tools'
import type {Notation} from './score'
import {RoundHome} from './home'
import './style.css'
import './screens.css'
import {CourseTable,Standings} from './score-panels'
import {finalRoundsForStats} from './statistics'
type Screen='home'|'setup'|'builder'|'presets'|'live'|'result'|'history'|'backup'|'photo'|'stats'
const titles:Record<Screen,string>={home:'나의 라운드',setup:'새 라운드',builder:'룰 빌더',presets:'나만의 프리셋',live:'실시간 스코어카드',result:'실시간 결과',history:'라운드 기록',backup:'백업과 복원',photo:'사진 점수 교정',stats:'라운드 통계'}
const signed=(n:number)=>(n>0?'+':'')+n.toLocaleString('ko-KR')
const uid=()=>crypto.randomUUID()
const today=()=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
function draft(rule=defaults()):Saved{return {id:uid(),title:'',date:today(),environment:'field',engine:ENGINE,revision:0,players:['선수 1','선수 2'].map(name=>({id:uid(),name,handicap:0})),holes:course(9),scores:[],rules:structuredClone(rule),events:[]}}
function course(count:number){return Array.from({length:count},(_,i)=>({par:4,si:i+1}))}
function Brand(){
  return <span className="brand"><svg className="notch-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#notch-art"/></svg>Notch</span>
}
function App(){
  const [db,setDb]=useState<Library>(empty),dbRef=useRef(db),busy=useRef(false),queue=useRef<Promise<unknown>>(Promise.resolve())
  const [ready,setReady]=useState(false)
  const [err,error]=useState(''),[note,notice]=useState(''),[newRound,setDraft]=useState(()=>draft())
  const [rules,setRules]=useState(defaults),[presetId,setPresetId]=useState(''),[name,setName]=useState(''),[fromSetup,from]=useState(false)
  const [restore,setRestore]=useState<Library>(),[historyMode,setHistoryMode]=useState<'merge'|'replace'>('merge')
  const [notation,setNotation]=useState<Notation>('relative')
  const scoreInputs=useRef<HTMLDivElement>(null),advanceLock=useRef(false),[advancing,setAdvancing]=useState(false)
  const errorBox=useRef<HTMLParagraphElement>(null)
  useEffect(()=>{if(err){errorBox.current?.focus();errorBox.current?.scrollIntoView({block:'center',behavior:'instant'})}},[err])
  const setupReturn=useRef('')
  const introStarted=useRef(performance.now())
  const [hole,setHole]=useState(0),[route,setRoute]=useState(location.hash),[toDelete,del]=useState(''),[undo,setUndo]=useState<Saved['events'][number]>()
  const backupInput=useRef<HTMLInputElement>(null),presetInput=useRef<HTMLInputElement>(null)
  const syncDb=(d:Library)=>{dbRef.current=d;setDb(d)}
  useEffect(()=>{read().then(d=>{syncDb(d);setReady(true)}).catch(e=>error(String(e)))
    const hash=()=>{setRoute(location.hash);error('');notice('');window.scrollTo(0,0)}
    const refresh=()=>{if(!document.hidden&&!busy.current)read().then(syncDb).catch(e=>error(String(e)))}
    window.addEventListener('hashchange',hash);document.addEventListener('visibilitychange',refresh)
    if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notice('오프라인 사용을 준비하지 못했습니다. 연결 상태를 확인해 주세요.'))
    return ()=>{window.removeEventListener('hashchange',hash);document.removeEventListener('visibilitychange',refresh)}
  },[])
  const [page,roundId]=route.replace(/^#\/?/,'').split('/')
  const screen:Screen=Object.hasOwn(titles,page)?page as Screen:'home'
  const go=(s:Screen,id='')=>{location.hash='/'+s+(id?'/'+id:'')}
  const round=db.rounds.find(r=>r.id===roundId),current=[...db.rounds].reverse().find(r=>!r.final)
  const report=round&&(round.final??calculate(round))
  useEffect(()=>{
    const splash=document.getElementById('launch')
    if(!splash)return
    const duration=ready ? 1800 : 3000
    const remaining=err ? 0 : Math.max(0,duration-(performance.now()-introStarted.current))
    const timer=window.setTimeout(()=>{
      splash.remove()
      document.getElementById('root')?.removeAttribute('inert')
    },remaining)
    return ()=>window.clearTimeout(timer)
  },[ready,err])
  const ranking=report?report.totals.map((points,seat)=>({seat,points})).sort((a,b)=>b.points-a.points):[]
  const leaders=ranking.filter(p=>p.points===ranking[0].points)
  const h=round?Math.min(hole,round.holes.length-1):0
  async function commit(f:(d:Library)=>void,message='저장했습니다.'){
    if(!ready)return false
    const op=queue.current.then(async()=>{busy.current=true;error('')
    try{const d=await write(dbRef.current.revision,f);syncDb(d);notice(message);return true}
    catch(e){error((e as Error).message);try{syncDb(await read())}catch{}return false}
    finally{busy.current=false}});queue.current=op;return op
  }
  function start(rules=defaults(),p?:Preset,next:'live'|'photo'|'result'='live'){setNotation('relative');const d=draft(rules);if(p)d.preset={id:p.id,version:p.revisions.at(-1)!.version};if(rules.games.some(g=>g.type==='nassau')||rules.after.mode==='front')d.holes=course(18);const size=Math.max(2,...rules.games.flatMap(g=>(g.pair??[]).map(i=>i+1)));while(d.players.length<size)d.players.push({id:uid(),name:'선수 '+(d.players.length+1),handicap:0});setDraft(d);go('setup',next==='live'?'':next)}
  function edit(p?:Preset,setup=false){if(setup)setupReturn.current=roundId??'';setPresetId(p?.id??'');setName(p?.name??'');setRules(structuredClone(p?.revisions.at(-1)?.rules??(setup?newRound.rules:defaults())));from(setup);go('builder')}
  function updateDraft(f:(d:Saved)=>void){setDraft(prev=>{const copy=structuredClone(prev);f(copy);return copy})}
  async function create(){const d=structuredClone(newRound);d.title=d.title.trim();d.scores=d.holes.map(()=>d.players.map(()=>null))
    if(await commit(lib=>{if(!d.title||!d.date)throw Error('코스 이름과 날짜를 입력하세요.');calculate(d);lib.rounds.push(d)})){setHole(0);setUndo(undefined);go(roundId==='photo'||roundId==='result'?roundId:'live',d.id)}}
  async function changeScore(seat:number,value:number|null|((current:number|null)=>number|null),source='manual'){
    if(!round)return false
    let event:Saved['events'][number]|undefined
    // Blur saves and stepper clicks share this queue. Read the latest committed
    // cell inside the transaction, not the render preceding the blur event.
    const ok=await commit(lib=>{const r=lib.rounds.find(r=>r.id===round.id)!,before=r.scores[h][seat]
      const after=typeof value==='function'?value(before):value
      setScore(r,h,seat,after,source);event={hole:h,seat,before,after,source}
    });if(ok)setUndo(event)
    return ok
  }
  const openRound=(r:Saved)=>{const first=r.scores.findIndex(row=>row.includes(null));setHole(first<0?0:first);setUndo(undefined);go(r.final?'result':'live',r.id)}
  async function advanceHole(showResult=false){
    if(!round||advanceLock.current)return
    const invalid=Array.from(scoreInputs.current?.querySelectorAll<HTMLInputElement>('input[data-score-input]')??[]).find(input=>!input.validity.valid)
    if(invalid){error(invalid.validationMessage);invalid.reportValidity();return}
    advanceLock.current=true;setAdvancing(true)
    const id=round.id,at=h,last=at+1===round.holes.length
    try{
      // Finish blur saves before filling untouched cells. A failed save must not
      // be disguised as a successful default-par confirmation.
      const pending=queue.current
      if(await pending===false){if(queue.current===pending)queue.current=Promise.resolve();return}
      if(await commit(lib=>{const r=lib.rounds.find(v=>v.id===id);if(!r||r.final)throw Error('수정할 라운드를 확인하세요.');r.scores[at].forEach((value,seat)=>{if(value===null)setScore(r,at,seat,r.holes[at].par,'default-par')})},`${at+1}번 홀 점수를 저장했습니다.`)){
        setUndo(undefined)
        if(location.hash==='#/live/'+id){if(last||showResult)go('result',id);else setHole(at+1)}
      }
    }finally{advanceLock.current=false;setAdvancing(false)}
  }
  const nameRules=(r:Rules)=>r.games.map(g=>games[g.type]).join(' + ')
  async function importPreset(file:File){try{if(file.size>100000)throw Error('프리셋 파일이 너무 큽니다.');const v=JSON.parse(await file.text());if(v.format!=='golf-ledger-preset'||v.schemaVersion!==1||typeof v.name!=='string')throw Error('프리셋 형식을 확인하세요.');validateRules(v.rules);setPresetId('');setName(v.name);setRules(v.rules);from(false);go('builder')}catch(e){error((e as Error).message)}}
  async function importBackup(file:File){error('');setRestore(undefined);try{if(file.size>20000000)throw Error('20MB 이하 파일을 선택하세요.');const v=parseBackup(await file.text());mergeBackup(db,v);setRestore(v);setHistoryMode('merge')}catch(e){setRestore(undefined);error((e as Error).message)}}
  let hero:ReactNode,body:ReactNode,side:ReactNode
  if(screen==='setup'){hero=<Hero label="코스와 선수" title={newRound.title||'라운드 준비'} detail={newRound.players.length+'인 · '+newRound.holes.length+'홀'}/>;body=<><div className="setup-grid"><section className="form-panel"><h2>어디서 플레이하나요?</h2><fieldset className="segmented"><legend>라운드 환경</legend>{(['field','screen'] as const).map(env=><label key={env}><input type="radio" name="environment" checked={newRound.environment===env} onChange={()=>updateDraft(d=>{d.environment=env})}/>{env==='field'?'필드':'스크린'}</label>)}</fieldset><Field label="코스 이름"><input value={newRound.title} maxLength={80} onChange={e=>updateDraft(d=>{d.title=e.target.value})}/></Field><Field label="날짜"><input type="date" value={newRound.date} onChange={e=>updateDraft(d=>{d.date=e.target.value})}/></Field>
    <Field label="홀 수"><select value={newRound.holes.length} onChange={e=>updateDraft(d=>{d.holes=course(+e.target.value)})}><option>9</option><option>18</option></select></Field>
    <details><summary>홀별 파와 난도</summary>{newRound.holes.map((v,i)=><div className="pair" key={i}><Num label={(i+1)+'번 파'} value={v.par} min={3} max={6} onChange={n=>updateDraft(d=>{d.holes[i].par=n})}/><Num label={(i+1)+'번 난도'} value={v.si} min={1} max={newRound.holes.length} onChange={n=>updateDraft(d=>{d.holes[i].si=n})}/></div>)}</details>
    </section><section className="form-panel"><h2>참가 선수 {newRound.players.length}명</h2>{newRound.players.map((p,i)=><div key={p.id} className="pair"><Field label={(i+1)+'번 선수 이름'}><input value={p.name} maxLength={40} onChange={e=>updateDraft(d=>{d.players[i].name=e.target.value})}/></Field><Num label={(i+1)+'번 선수 플레이 핸디'} min={-108} max={108} value={p.handicap} onChange={n=>updateDraft(d=>{d.players[i].handicap=n})}/></div>)}<div className="pair"><Btn disabled={newRound.players.length===8} onClick={()=>updateDraft(d=>{d.players.push({id:uid(),name:'선수 '+(d.players.length+1),handicap:0})})}>선수 추가</Btn><Btn disabled={newRound.players.length===2} onClick={()=>updateDraft(d=>{d.players.pop()})}>마지막 선수 제외</Btn></div>
    <h3>적용할 룰</h3><Field label="저장된 프리셋 적용"><select value={newRound.preset?.id??''} onChange={e=>{const p=db.presets.find(p=>p.id===e.target.value);updateDraft(d=>{d.rules=structuredClone(p?.revisions.at(-1)?.rules??defaults());d.preset=p?{id:p.id,version:p.revisions.at(-1)!.version}:undefined})}}><option value="">이번 라운드 룰</option>{db.presets.filter(p=>!p.deleted).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
    <Row label="적용 게임" value={nameRules(newRound.rules)}/><Btn onClick={()=>edit(undefined,true)}>룰 편집</Btn></section></div><div className="page-cta"><Btn primary onClick={create}>라운드 시작</Btn></div></>}
  if(screen==='builder'){hero=<Hero label="기준과 조합" title={name||'모임 룰 만들기'} detail={nameRules(rules)}/>;body=<><div className="builder-grid"><section className="form-panel"><Builder rules={rules} set={setRules}/></section><section className="form-panel rule-preview"><h2>계산 예시</h2><RuleGuide rules={rules} expanded/><Field label="프리셋 이름"><input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></Field>
    <Btn primary onClick={async()=>{let saved:Preset|undefined;if(await commit(d=>{saved=savePreset(d,name,rules,presetId||undefined)})){if(fromSetup&&saved){const p=saved;updateDraft(d=>{d.rules=structuredClone(rules);d.preset={id:p.id,version:p.revisions.length}});go('setup',setupReturn.current)}else go('presets')}}}>프리셋 저장</Btn>
    {fromSetup&&<Btn onClick={()=>{try{validateRules(rules,newRound.players.length,newRound.holes.length);updateDraft(d=>{d.rules=structuredClone(rules);delete d.preset});go('setup',setupReturn.current)}catch(e){error((e as Error).message)}}}>이번 라운드에만 적용</Btn>}</section></div></>}
  if(screen==='presets'){const list=db.presets.filter(p=>!p.deleted).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite));hero=<Hero label="저장한 룰" title={list[0]?.name??'나의 게임 룰'} detail={'개인 프리셋 '+list.length+'개'}/>;body=<><div className="library-grid"><section className="preset-list"><h2>나의 프리셋</h2><Btn primary onClick={()=>edit()}>프리셋 만들기</Btn>{!list.length&&<p>저장한 프리셋이 없습니다.</p>}{list.map(p=><section className="card" key={p.id}><h3>{p.name}</h3><p>필드 · 스크린 · v{p.revisions.length} · {nameRules(p.revisions.at(-1)!.rules)} · 배판 {p.revisions.at(-1)!.rules.factors.length}개 · {p.revisions.at(-1)!.rules.basis==='net'?'Net':'Gross'}</p><RuleGuide rules={p.revisions.at(-1)!.rules}/><Btn primary onClick={()=>start(p.revisions.at(-1)!.rules,p)}>이 룰로 시작</Btn><div className="actions"><Btn onClick={()=>edit(p)}>수정</Btn><Btn onClick={()=>commit(d=>{savePreset(d,p.name+' 복사',p.revisions.at(-1)!.rules)})}>복제</Btn><Btn onClick={()=>commit(d=>{d.presets.find(x=>x.id===p.id)!.favorite=!p.favorite})}>{p.favorite?'즐겨찾기 해제':'즐겨찾기'}</Btn><Btn onClick={()=>download('golf-ledger-preset.json',JSON.stringify(presetFile(p),null,2))}>공유 파일</Btn><Btn onClick={()=>del(p.id)}>삭제</Btn></div>{toDelete===p.id&&<div role="group"><p>‘{p.name}’을 목록에서 삭제할까요? 이전 라운드는 계속 열 수 있습니다.</p><Btn onClick={()=>del('')}>취소</Btn><Btn onClick={async()=>{if(await commit(d=>{d.presets.find(x=>x.id===p.id)!.deleted=true}))del('')}}>삭제 확인</Btn></div>}</section>)}
    </section><section className="preset-list"><h2>기본 게임으로 시작</h2>{(Object.keys(games) as GameType[]).map(k=>{const r=defaults();r.games=[template(k)];return <article className="card" key={k}><Btn onClick={()=>start(r)}>{games[k]}</Btn><p>{explanations[k][0]}</p><RuleGuide rules={r}/></article>})}<input hidden ref={presetInput} type="file" accept=".json" onChange={e=>{if(e.target.files?.[0])importPreset(e.target.files[0]);e.target.value=''}}/><Btn onClick={()=>presetInput.current?.click()}>프리셋 가져오기</Btn></section></div></>}
  if(screen==='live'&&round&&!round.final){const cell=round.holes[h];side=<CourseTable round={round} hole={h} select={setHole} disabled={advancing}/>;hero=<Hero label={round.title+' · '+(h<9?'전반':'후반')} title={String(h+1).padStart(2,'0')+'번 홀'} detail={'PAR '+cell.par+' · 난도 '+cell.si+' · '+round.players.length+'인'}/>;body=<fieldset className="score-entry-fields" disabled={advancing} aria-busy={advancing}><h3>선수별 타수</h3><NotationSelect value={notation} set={setNotation}/><div className="holebar" aria-label="홀 이동">{round.holes.map((_,i)=><button key={i} aria-label={(i+1)+'번 홀'} aria-current={i===h?'step':undefined} onClick={()=>setHole(i)}>{String(i+1).padStart(2,'0')}</button>)}</div>
    <p id="score-default-help">기본값은 파(E)입니다. 다음 홀·실시간 결과·결과 보기를 누르면 변경하지 않은 선수도 파로 저장합니다. 미입력으로 남기려면 홀 번호로 이동하세요.</p><div ref={scoreInputs}>{round.players.map((p,i)=>{const v=round.scores[h][i];return <div className="stepper" key={p.id}><span className="score-name"><b>{p.name}</b><small>{v===null?'기본 파 · 저장 전':v===cell.par?'파 E':(v<cell.par?'언더파 ':'오버파 ')+signed(v-cell.par)}</small></span><button aria-label={p.name+' 한 타 줄이기'} onClick={()=>changeScore(i,current=>Math.max(1,(current??cell.par)-1))}>−</button><ScoreInput key={[round.id,h,i,v,notation].join('-')} round={round} hole={h} seat={i} notation={notation} error={error} save={n=>changeScore(i,n)}/><button aria-label={p.name+' 한 타 늘리기'} onClick={()=>changeScore(i,current=>Math.min(99,(current??cell.par)+1))}>+</button></div>})}</div>
    <Btn onClick={async()=>{if(undo&&await commit(d=>{const r=d.rounds.find(x=>x.id===round.id)!;if(r.scores[undo.hole][undo.seat]!==undo.after)throw Error('이미 변경된 셀입니다.');setScore(r,undo.hole,undo.seat,undo.before,'undo')}))setUndo(undefined)}} disabled={!undo}>직전 입력 복구</Btn>
    <div className="mobile-score-table"><ScoreTable round={round}/></div>{round.environment==='screen'&&<AssistPanel round={round} hole={h} update={(key,data)=>commit(db=>{const r=db.rounds.find(v=>v.id===round.id)!;if(r.final)throw Error('확정된 라운드입니다.');const record=r.assists??={};record[key]={...(record[key]??{mulligans:0,gimme:false,autoHoleOut:false}),...data};r.revision++},'스크린 보조 기록을 저장했습니다.')}/>}
    {round.rules.games.filter(g=>g.type==='match').map(g=><Field key={g.id} label={games.match+' 홀 컨시드'}><select value={round.concessions?.[g.id]?.[h+1]??''} onChange={e=>{const v=e.target.value;commit(d=>{const r=d.rounds.find(x=>x.id===round.id)!;setConcession(r,g.id,h+1,v===''?null:+v)})}}><option value="">타수로 판정</option>{g.pair!.map(i=><option key={i} value={i}>{round.players[i].name} 홀 승리</option>)}</select></Field>)}
    <div className="pair"><Btn onClick={()=>advanceHole(true)}>실시간 결과</Btn><Btn onClick={()=>go('photo',round.id)}>사진에서 가져오기</Btn></div><div className="page-cta"><Btn primary disabled={advancing} onClick={()=>advanceHole()}>{h+1<round.holes.length?'다음 홀':'결과 보기'}</Btn></div></fieldset>}
  if(screen==='result'&&round&&report){hero=<Hero label={round.title+' · '+(round.final?'확정':round.scores.every(row=>row.every(v=>v===null))&&!report.entries.length?'미입력':'잠정')} title={report.through===0&&!report.entries.length&&!round.final?'점수 입력 대기':round.rules.games.every(g=>g.type==='stableford')&&!report.entries.length?'스테이블포드 경기점수':leaders.map(v=>round.players[v.seat].name).join(' · ')+' '+signed(leaders[0].points)+' P'} detail={report.through+'홀 타수 반영 · '+nameRules(round.rules)}/>;body=<><Standings key={round.id} round={round} totals={report.totals} entries={report.entries} stable={report.stable}/>
    {round.rules.games.filter(g=>g.type==='match').map(g=>{const m=matchProgress(round,g);return <Row key={g.id} label={'매치 · '+round.players[g.pair![0]].name+' 기준'} value={signed(m.lead)+'홀 · '+(m.closed?'종료':'진행')}/>})}
    <details open><summary>홀별 계산 근거</summary>{!report.entries.length&&!report.audit.length&&<p>점수가 모두 입력된 첫 홀부터 정산합니다.</p>}{round.holes.map((_,i)=>{const a=report.audit[i],rows=report.entries.filter(e=>e.hole===i+1);if(!a&&!rows.length)return null;return <details key={i}><summary>{i+1}번 홀 · {rows.length}건</summary>{a&&<><p>총타 {round.scores[i].join(' / ')} · 보정 {a.net.join(' / ')} · {a.factor}배</p>{a.triggers.map(k=><p key={k}>적용 조건 {round.rules.factors.find(f=>f.id===k)?.trigger}</p>)}{a.notes.map(n=><p key={n}>{n}</p>)}{!!a.discarded.length&&<p>마지막 홀 다음 배판 종료</p>}</>}{rows.map((e,k)=><Row key={k} label={round.players[e.from].name+' → '+round.players[e.to].name+' · '+e.reason} value={e.points+' P'}/>)}</details>})}</details>
    {round.final?<Btn onClick={async()=>{const r=correction(round);if(await commit(d=>d.rounds.push(r)))openRound(r)}}>정정 사본 만들기</Btn>:<><Btn primary onClick={()=>go('live',round.id)}>스코어카드 계속</Btn><Btn disabled={!report.complete} onClick={()=>commit(d=>{finalize(d.rounds.find(x=>x.id===round.id)!)},'결과를 확정했습니다.')}>결과 확정</Btn></>}<Row label="장부 순합" value={report.totals.reduce((a,b)=>a+b,0)+' P'}/></>}
  if(screen==='history'){hero=<Hero label="보관된 라운드" title={db.rounds.length+'개 라운드'} detail="확정 장부와 정정 이력을 확인하세요."/>;body=<><div className="history-grid"><section className="record-list"><h2>저장한 라운드</h2>{db.rounds.slice().reverse().map(r=><Btn key={r.id} onClick={()=>openRound(r)}>{r.title} · {r.environment==='screen'?'스크린':r.environment==='field'?'필드':'환경 미기록'} · {r.date} · {r.previous?'정정판 · ':''}{r.final?'확정':'진행 중'}</Btn>)}{!db.rounds.length&&<Btn primary onClick={()=>start()}>첫 라운드 만들기</Btn>}</section><section className="form-panel"><h2>기록 관리</h2><Btn onClick={()=>go('backup')}>백업 및 복원</Btn><Btn onClick={()=>go('stats')}>통계 보기</Btn></section></div></>}
  if(screen==='stats'){const final=finalRoundsForStats(db.rounds);const cells=final.flatMap(r=>r.scores.flatMap((row,i)=>row.flatMap(s=>s===null?[]:[{s,par:r.holes[i].par}])));hero=<Hero label="확정 기록" title={final.length+' 라운드'} detail="원본별 마지막 확정 사본 1개 · 보관 순서 기준"/>;body=<div className="stat-grid"><Row label="기록한 선수·홀" value={cells.length}/><Row label="홀당 평균 총타" value={cells.length?(cells.reduce((n,c)=>n+c.s,0)/cells.length).toFixed(2):'—'}/><Row label="버디율" value={cells.length?(100*cells.filter(c=>c.s===c.par-1).length/cells.length).toFixed(1)+'%':'—'}/></div>}
  if(screen==='backup'){hero=<Hero label="기기 이동" title="기록 백업" detail="프리셋 버전, 라운드와 확정 장부를 JSON으로 보관합니다."/>;body=<><div className="backup-grid"><section className="form-panel"><h2>기록 내보내기</h2><p>라운드와 프리셋을 JSON 파일로 저장합니다.</p><Btn primary onClick={()=>download('golf-ledger-'+today()+'.json',exportBackup(db))}>백업 내려받기</Btn></section><section className="form-panel"><h2>백업 복원</h2><input hidden ref={backupInput} type="file" accept=".json" onChange={e=>{if(e.target.files?.[0])importBackup(e.target.files[0]);e.target.value=''}}/><Btn onClick={()=>backupInput.current?.click()}>백업 파일 열기</Btn>{restore&&<><h3>복원 미리보기</h3><Field label="복원 방식"><select value={historyMode} onChange={e=>setHistoryMode(e.target.value as typeof historyMode)}><option value="merge">기존 기록과 병합</option><option value="replace">현재 기록 전체 교체</option></select></Field><Row label="파일 내용" value={restore.rounds.length+' 라운드 · '+restore.presets.length+' 프리셋'}/><Row label="병합 시 충돌 사본" value={mergeBackup(db,restore).conflicts}/><Btn onClick={()=>setRestore(undefined)}>취소</Btn><Btn primary onClick={async()=>{if(await commit(d=>Object.assign(d,historyMode==='merge'?mergeBackup(d,restore).data:restore),'복원을 완료했습니다.'))setRestore(undefined)}}>{historyMode==='replace'?'현재 기록 전체 교체 확인':'병합 확인'}</Btn></>}</section></div></>}
  if(screen==='photo'&&round&&!round.final){hero=<Hero label="사진 점수 교정" title={round.title} detail="원본과 점수 후보를 대조한 뒤 적용하세요."/>;body=<Photo key={round.id} round={round} onApply={async(cells)=>{const ok=await commit(d=>{const r=d.rounds.find(x=>x.id===round.id)!;if(r.revision!==round.revision)throw Error('라운드가 변경되었습니다. 다시 확인하세요.');cells.forEach(c=>{if(c.par!==undefined&&r.holes[c.hole].par!==c.par){r.holes[c.hole].par=c.par;r.revision++}setScore(r,c.hole,c.seat,c.value,c.source)})});if(ok)go('live',round.id)}}/>}
  const target=round??current??db.rounds.at(-1)
  function openTask(task:'photo'|'result'){go(task,target?.id)}
  if((screen==='photo'||screen==='result')&&!body){
    const photo=screen==='photo'
    const options=db.rounds.slice().reverse().filter(r=>!photo||!r.final)
    const locked=photo&&round?.final
    body=<section className="form-panel">
      <h2>{locked?'확정된 라운드':roundId&&!round?'라운드를 찾을 수 없습니다':options.length?'라운드를 선택하세요':photo?'교정할 라운드가 필요합니다':'아직 결과 장부가 없습니다'}</h2>
      <p>{locked?round.title+'의 점수를 고치려면 정정 사본을 만드세요.':photo?'사진의 점수를 연결할 코스와 선수를 먼저 정하세요.':'라운드를 만들고 점수를 입력하면 이곳에서 선수별 포인트와 계산 근거를 볼 수 있습니다.'}</p>
      {locked&&<Btn primary onClick={async()=>{const copy=correction(round);if(await commit(d=>d.rounds.push(copy)))go('photo',copy.id)}}>정정 사본에서 사진 교정</Btn>}
      {options.map(r=><Btn key={r.id} onClick={()=>go(screen,r.id)}>{r.title} · {r.date} · {r.final?'확정':'진행 중'}</Btn>)}
      <Btn primary={!locked} onClick={()=>start(defaults(),undefined,screen)}>{photo?'새 라운드로 사진 교정':'새 라운드로 장부 시작'}</Btn>
      {!photo&&!db.rounds.length&&<Btn onClick={()=>go('backup')}>백업에서 라운드 복원</Btn>}
    </section>
  }
  if(!body&&ready)body=<><p>이 주소에서 열 수 있는 라운드가 없습니다.</p><Btn onClick={()=>go('history')}>기록 보기</Btn></>
  if(screen==='home')return <RoundHome brand={<Brand/>} rounds={db.rounds} ready={ready} error={err} notice={note}
    start={()=>start()} openRound={openRound} presets={()=>go('presets')} history={()=>go('history')}
    photo={()=>openTask('photo')} result={()=>openTask('result')}/>
  const active=screen==='setup'?'live':screen==='builder'?'presets':['backup','stats'].includes(screen)?'history':screen
  const showTabs=['history','stats','presets','backup'].includes(screen)
  const back=()=>{if(screen==='photo'&&round)openRound(round);else if(screen==='builder')fromSetup?go('setup',setupReturn.current):go('presets');else if(screen==='backup'||screen==='stats')go('history');else go('home')}
  const actions=[
    {key:'home',label:'라운드 홈',run:()=>go('home')},
    {key:'live',label:'스코어카드',run:()=>target?openRound(target):start()},
    {key:'presets',label:'프리셋',run:()=>go('presets')},
    {key:'photo',label:'사진 교정',run:()=>openTask('photo')},
    {key:'result',label:'결과 장부',run:()=>openTask('result')},
    {key:'history',label:'라운드 기록',run:()=>go('history')}
  ]
  return <div className={'screen-layout view-'+screen}>
    <aside className="home-rail" aria-label="화면 탐색"><a className="home-brand" href="#/home" aria-label="Notch 홈"><Brand/></a>
      {actions.map(item=><button key={item.key} aria-current={item.key===active?'page':undefined} onClick={item.run}>{item.label}</button>)}</aside>
    <main className="screen-main"><header className="screen-heading"><button className="back" aria-label="이전 화면" onClick={back}>‹</button><h1>{screen==='result'&&!round?'결과 장부':titles[screen]}</h1>
      <a className="mobile-home-link" href="#/home" aria-label="Notch 홈">홈</a>
      <details className="route-menu" key={route}><summary>메뉴</summary><div>{actions.map(item=><button key={item.key} onClick={item.run}>{item.label}</button>)}</div></details></header>
      {err&&<p ref={errorBox} tabIndex={-1} className="error" role="alert">{err}</p>}
      <div className={side?'screen-split':'screen-content'}>{side}<div className="screen-work">
        {hero}{ready?body:<p role="status">기록을 여는 중…</p>}
      </div></div><output aria-live="polite">{note}</output>
      {showTabs&&<nav className="screen-nav" aria-label="주요 메뉴">
        <button onClick={()=>go('home')}><i className="icon-home"/>라운드</button>
        <button aria-current={active==='presets'?'page':undefined} onClick={()=>go('presets')}><i className="icon-presets"/>프리셋</button>
        <button aria-current={active==='history'?'page':undefined} onClick={()=>go('history')}><i className="icon-history"/>라운드 기록</button></nav>}
    </main></div>
}
import {Photo} from './photo'
createRoot(document.getElementById('root')!).render(<App/>)
