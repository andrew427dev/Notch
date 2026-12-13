import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {defaults,calculate,matchProgress,validateRules,ENGINE,type Rules} from './engine'
import {finalize,correction,savePreset,setScore,setConcession,type Saved,type Preset} from './records'
import {download} from './storage'
import {useLibrary,ResultSource} from './use-library'
import {useEditorDrafts,useEditorDraftStorage} from './use-editor-drafts'
import {useNavigationEvents,type Screen} from './use-navigation-events'
import {storedRoundReport,makeRangeRecoveryCopy} from './range-recovery'
import {copyPresetName,exportBackup,sameJson} from './records'
import {applyCourse,presetBase,presetMatchesBase} from './edit-conflicts'
import {insertRoundOnce} from './round-write'
import {Builder} from './builder'
import {Btn,Field,Hero,Row,games} from './fields'
import {ScoreRow,ScoreTable,NotationSelect,AssistPanel,RuleGuide} from './round-tools'
import type {Notation} from './score'
import {RoundHome} from './home'
import {destinationTitle,homeTargets} from './home-archive'
import {useHomeArchive} from './use-home-archive'
import {saveQuickRates,type QuickRates} from './quick-rates'
import {eighteenReason,gameLabel} from './setup-summary'
import {CourseTable,Standings} from './score-panels'
import {ResultShare} from './result-share'
import {playerLabels,entryReason,matchSettlementPending,matchOutcomeLines} from './result-share-data'
import {Setup,CourseEditor} from './setup'
import {History,Backup,Presets,Stats,Help} from './library-screens'
import {Photo} from './photo'
import {requirePhotoTarget} from './photo-target'
import {RecoveryBoundary} from './recovery'
import {localDate,roundStatus,firstMissing,currentHole,rememberHole,completedHoles,resizeCourse,setupErrors,friendlyError,readableReason,triggerNames} from './ux'
import {loadDraft,saveDraft} from './drafts'
import {QuickStart} from './quick-start'
import {QuickLive} from './quick-live'
import {QuickResult} from './quick-result'
import {saveQuickHole,updateQuickPar,type HoleDraft} from './quick-score'
import './style.css'
import './screens.css'
import './ux-improvements.css'
import './notch-theme.css'
import './quick-live.css'
import {RouteMenu} from './navigation-menu'

const titles:Record<Screen,string>={home:'나의 라운드',setup:'새 라운드',builder:'모임 룰 편집',presets:'모임 룰',live:'실시간 스코어카드',result:'잠정 결과',history:'라운드 기록',backup:'백업과 복원',photo:'사진 점수 교정',stats:'라운드 통계',help:'설치·도움말'}
const signed=(n:number)=>(n>0?'+':'')+n.toLocaleString('ko-KR')
const uid=()=>crypto.randomUUID()
const today=localDate
function course(count:number){return Array.from({length:count},(_,i)=>({par:4,si:i+1}))}
function draft(rule=defaults()):Saved{return {id:uid(),title:'',date:today(),environment:'field',engine:ENGINE,revision:0,players:['선수 1','선수 2'].map(name=>({id:uid(),name,handicap:0})),holes:course(9),scores:[],rules:structuredClone(rule),events:[]}}
function Brand(){return <span className="brand"><svg className="notch-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#notch-art"/></svg>Notch</span>}
function ResumeDialog({kind,title,resume,fresh,cancel}:{kind:string,title:string,resume:()=>void,fresh:()=>void,cancel:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close()},[])
  return <dialog ref={ref} className="resume-dialog" onCancel={e=>{e.preventDefault();cancel()}} aria-labelledby="resume-title"><h2 id="resume-title">작성 중인 {kind}이 있습니다</h2><p>{title||'이름 없는 초안'}</p><p>새로 작성하면 이 초안을 교체합니다. 이미 저장한 기록은 유지됩니다.</p><div className="screen-work"><Btn primary onClick={resume}>이어서 작성</Btn><Btn onClick={fresh}>초안 대신 새로 작성</Btn><Btn onClick={cancel}>취소</Btn></div></dialog>
}
function App(){
  const [retainedPhotoRound,setRetainedPhotoRound]=useState<Saved>()
  const [err,error]=useState(''),[note,notice]=useState('')
  const {db,ready,loadError,load,commit,queue,readCurrent,resultSource}=useLibrary({error,notice})
  const editorDrafts=useEditorDrafts(draft,()=>course(18))
  const {newRound,setDraft,setupActive,setSetupActive,reserve,setReserve,draftNext,setDraftNext,courseNotice,setCourseNotice,rules,setRules,presetId,setPresetId,name,setName,editBase,setEditBase,ruleSaveLock,savingRule,setSavingRule,fromSetup,from,ruleReturn,setRuleReturn,ruleActive,setRuleActive}=editorDrafts
  const [choice,setChoice]=useState<{kind:'setup'|'rule',fresh:()=>void,imported?:boolean,forPhoto?:boolean}>()
  const presetRead=useRef(0)
  function cancelPresetRead() { presetRead.current++ }
  const [positions,setPositions]=useState<Record<string,number>>(()=>loadDraft('positions',v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v).every(n=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<18))??{})
  const [notation,setNotation]=useState<Notation>('relative'),[route,setRoute]=useState(location.hash)
  const [undo,setUndo]=useState<(Saved['events'][number]&{roundId:string,snapshot:Saved})>()
  const [appliedUndo,setAppliedUndo]=useState<typeof undo>()
  const [parUndo,setParUndo]=useState<{roundId:string,hole:number,seats:number[],revision:number,snapshot:Saved}>()
  const [quickCopy,setQuickCopy]=useState<Saved>()
  const quickDirty=useRef(false),previousQuickHole=useRef<{id:string,h:number}|undefined>(undefined)
  const [quickUndo,setQuickUndo]=useState<{before:Saved,after:Saved,hole:number}>()
  const createLock=useRef(false),[creating,setCreating]=useState(false)
  const scoreInputs=useRef<HTMLFieldSetElement>(null),advanceLock=useRef(false),[advancing,setAdvancing]=useState(false),navigationBusy=useRef(false)
  const focusFailedScore=useRef(false),scoreTransitionLock=useRef(false),[scoreTransitioning,setScoreTransitioning]=useState(false)
  const rejectedScoreWrite=useRef<Promise<unknown> | undefined>(undefined)
  const errorBox=useRef<HTMLParagraphElement>(null),introStarted=useRef(performance.now()),photoDirty=useRef(false),courseDirty=useRef(false),draftStorageFailed=useRef({setup:false,rule:false})
  const routeRef=useRef(route),approvedHash=useRef<string|undefined>(undefined),trail=useRef<{route:string,y:number,focus?:string}[]>([]),returnPosition=useRef<{y:number,focus?:string}|undefined>(undefined)
  routeRef.current=route
  const guardRef=useRef<()=>Promise<boolean>>(async()=>true),navRef=useRef<(s:Screen,id?:string)=>void>(()=>{})
  const [page,roundId]=route.replace(/^#\/?/,'').split('/'),screen:Screen=Object.hasOwn(titles,page)?page as Screen:'home'
  const round=db.rounds.find(r=>r.id===roundId)
  const {archived,archive,resetArchive}=useHomeArchive(error,notice)
  const {current,latest,resultRound}=homeTargets(db.rounds,archived)
  const h=round?currentHole(round,positions):0
  const report=round&&(round.final??storedRoundReport(round))
  const nameRules=(r:Rules)=>r.games.map(g=>games[g.type]).join(' + ')
  const quickPhotoSetup=screen==='setup'&&roundId==='quick-photo'
  const pageTitle=quickPhotoSetup?'사진 교정 준비':screen==='result'?(round?.final?'확정 결과':round?'잠정 결과':'결과 장부'):titles[screen]
  useNavigationEvents({routeRef,approvedHash,trail,returnPosition,guardRef,navRef,photoDirty,courseDirty,ruleSaveLock,draftStorageFailed,advanceLock,
    onRouteChange:()=>{cancelPresetRead();setChoice(old=>old?.imported?undefined:old)},setRoute,error,notice})
  useEditorDraftStorage(editorDrafts,draftStorageFailed,notice)
  // Pin the recovered editing position before the live screen can accept input.
  // This also covers restored rounds and direct links, not just newly created rounds.
  useLayoutEffect(()=>{
    if(ready&&screen==='live'&&round&&!round.final)setPositions(old=>rememberHole(round,old))
  },[ready,screen,round?.id,h])
  useEffect(()=>{saveDraft('positions',positions)},[positions])
  useLayoutEffect(()=>{if(!err)return;const input=document.querySelector<HTMLElement>('main [aria-invalid="true"]');if(input){let parent=input.parentElement;while(parent){if(parent instanceof HTMLDetailsElement)parent.open=true;parent=parent.parentElement}input.focus();input.scrollIntoView({block:'center'})}else{errorBox.current?.focus();errorBox.current?.scrollIntoView({block:'center'})}},[err])
  useLayoutEffect(()=>{
    document.title=pageTitle+' · Notch'
    if(!ready)return
    // Restore route focus before the new page accepts its first keystroke.
    const destination=returnPosition.current
    returnPosition.current=undefined
    const focus=(destination?.focus?document.getElementById(destination.focus):null)??document.querySelector<HTMLElement>('main h1')
    if(destination?.focus&&focus){let parent=focus.parentElement;while(parent){if(parent instanceof HTMLDetailsElement)parent.open=true;parent=parent.parentElement}}
    focus?.focus({preventScroll:true})
    window.scrollTo(0,destination?.y??0)
  },[route,ready,pageTitle])
  useLayoutEffect(()=>{
    const previous=previousQuickHole.current
    const current=ready&&screen==='live'&&round?.quick?{id:round.id,h}:undefined
    previousQuickHole.current=current
    if(current&&previous?.id===current.id&&previous.h!==h){
      document.querySelector<HTMLElement>('.ql-open-map')?.focus({preventScroll:true})
    }
  },[screen,roundId,h,ready])
  useEffect(()=>{if(screen!=='live'||!ready)return;const handle=requestAnimationFrame(()=>{
    document.querySelector<HTMLElement>('.live-position, .ql-top')?.scrollIntoView({block:'start'})
    document.querySelector<HTMLElement>('.holebar [aria-current]')?.scrollIntoView({block:'nearest',inline:'center'})
  });return()=>cancelAnimationFrame(handle)},[screen,roundId,h,ready])
  useEffect(()=>{const splash=document.getElementById('launch');if(!splash)return
    const remaining=err?0:Math.max(0,(ready?1800:3000)-(performance.now()-introStarted.current))
    const timer=setTimeout(()=>{splash.remove();document.getElementById('root')?.removeAttribute('inert');document.querySelector<HTMLElement>('main h1')?.focus({preventScroll:true})},remaining)
    return()=>clearTimeout(timer)
  },[ready,err])
  async function finishScores() {
    if (screen !== 'live') return true
    const active = document.activeElement
    if (active instanceof HTMLInputElement && active.matches('[data-score-input]')) active.blur()

    function scoresValid() {
      const inputs = scoreInputs.current?.querySelectorAll<HTMLInputElement>('input[data-score-input]') ?? []
      const invalid = Array.from(inputs).find(input => !input.validity.valid || input.getAttribute('aria-invalid') === 'true')
      if (!invalid) return true
      error(invalid.validationMessage || '저장하지 못한 타수를 다시 확인하세요.')
      invalid.focus()
      invalid.reportValidity()
      return false
    }
    if (!scoresValid()) return false
    // A failed write in one row can precede a successful write in another.
    // Inspect row errors after draining the queue as well as on initial blur.
    let pending
    do {
      pending = queue.current
      if (await pending === false) {
        if (queue.current === pending) queue.current = Promise.resolve()
        return false
      }
    } while (pending !== queue.current)
    return scoresValid()
  }
  function releaseScoreTransition() {
    scoreTransitionLock.current=false
    setScoreTransitioning(false)
  }
  // A hash change commits on a later browser event. Keep the outgoing score
  // fields locked until the destination has actually replaced them.
  useLayoutEffect(()=>{
    if(scoreTransitionLock.current)releaseScoreTransition()
  },[route])
  function claimScoreErrorFocus(input:HTMLInputElement) {
    if(!focusFailedScore.current||input.matches(':disabled'))return
    focusFailedScore.current=false
    input.focus()
  }
  async function holdScoreInputs() {
    if(!scoreInputs.current)return true
    if(advanceLock.current||scoreTransitionLock.current)return false
    scoreTransitionLock.current=true
    focusFailedScore.current=false
    // Blur enqueues the active edit before disabling its field.
    const pending=finishScores()
    flushSync(()=>setScoreTransitioning(true))
    try { if(await pending)return true }
    catch(e){error(friendlyError(e))}
    focusFailedScore.current=true
    flushSync(releaseScoreTransition)
    const invalid=scoreInputs.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"],input:invalid')
    if(invalid)claimScoreErrorFocus(invalid)
    return false
  }
  async function changeScoreView(change:()=>void) {
    if(!await holdScoreInputs())return
    // Enable the fields in the same render that replaces their hole/notation.
    flushSync(()=>{change();releaseScoreTransition()})
  }
  async function canLeave(){
    if(screen==='presets')cancelPresetRead()
    const active=document.activeElement;if(active instanceof HTMLInputElement&&active.matches('[data-rule-draft]'))active.blur()
    if(ruleSaveLock.current){notice('룰을 저장하는 중입니다. 잠시 후 이동하세요.');return false}
    if(advanceLock.current){notice('현재 홀을 저장하는 중입니다. 잠시 후 이동하세요.');return false}
    const rateEditor=document.querySelector('dialog.qr-rates[open][data-dirty="true"]')
    if(rateEditor&&!window.confirm('저장하지 않은 정산 금액 변경을 버리고 이동할까요?'))return false
    if(!await holdScoreInputs())return false
    if((quickDirty.current&&!window.confirm('현재 홀의 변경 사항이 아직 저장되지 않았습니다. 저장된 점수만 반영한 채 나갈까요?'))||
       (courseDirty.current&&!window.confirm('저장하지 않은 코스 변경이 사라집니다. 이 화면을 나갈까요?'))||
       (photoDirty.current&&!window.confirm('선택한 사진과 아직 적용하지 않은 교정 내용이 사라집니다. 사진 교정을 나갈까요?'))){
      releaseScoreTransition()
      return false
    }
    return true
  }
  guardRef.current=canLeave
  async function go(s:Screen,id='',force=false){
    const next='/'+s+(id?'/'+id:'');if(location.hash==='#'+next)return
    if(navigationBusy.current)return;navigationBusy.current=true
    try{if(!force&&!await canLeave())return
      const active=document.activeElement as HTMLElement|null
      trail.current.push({route:routeRef.current,y:window.scrollY,focus:active?.id||undefined})
      approvedHash.current='#'+next;location.hash=next
    }finally{navigationBusy.current=false}
  }
  navRef.current=(s,id)=>{void go(s,id)}
  async function back(){if(!await canLeave())return
    const previous=trail.current.at(-1)
    if(previous){trail.current.pop();returnPosition.current={y:previous.y,focus:previous.focus};approvedHash.current=previous.route;history.back()}
    else if(screen==='builder')void go(fromSetup?'setup':'presets',fromSetup?ruleReturn:'',true)
    else if(screen==='photo'&&round)void go('live',round.id,true)
    else void go(['backup','stats'].includes(screen)?'history':'home','',true)
  }
  function moveHole(value:number){if(round)setPositions(old=>({...old,[round.id]:value}))}
  async function startQuick(next:Saved,destination:'live'|'photo'='live'){
    if(createLock.current||!next.quick)return false
    createLock.current=true
    try{
      const ok=await commit(lib=>insertRoundOnce(lib,next),'간편 라운드를 시작합니다.')
      if(ok){
        setQuickCopy(undefined);setQuickUndo(undefined)
        setPositions(old=>({...old,[next.id]:0}))
        await go(destination,next.id,true)
      }
      return ok
    }finally{createLock.current=false}
  }
  // Never apply an edit, undo or confirmation to a different revision of the ledger.
  async function updateQuick(change:(target:Saved)=>void,message:string){
    if(!round?.quick||round.final||advanceLock.current)return false
    advanceLock.current=true;setAdvancing(true)
    try{
      return await commit(lib=>{
        const target=lib.rounds.find(r=>r.id===round.id)
        if(!target||target.final||!sameJson(target,round))throw Error('다른 화면에서 라운드가 변경되었습니다. 최신 점수를 확인하세요.')
        change(target)
      },message)
    }finally{advanceLock.current=false;setAdvancing(false)}
  }
  async function saveQuick(data:HoleDraft,skip:boolean,toResult:boolean){
    if(!round?.quick)return false
    let after:Saved|undefined
    const ok=await updateQuick(target=>{
      saveQuickHole(target,h,data,skip)
      after=structuredClone(target)
    },(h+1)+'번 홀 '+(skip?'확인한 타수만 저장했습니다.':'저장 완료'))
    if(ok&&after){
      quickDirty.current=false
      setQuickUndo(sameJson(round,after)?undefined:{before:round,after,hole:h})
      if(location.hash==='#/live/'+round.id){
        if(toResult||h+1===round.holes.length){
          const next=firstMissing(after)
          if(next>=0)moveHole(next)
          await go('result',round.id,true)
        }
        else moveHole(h+1)
      }
    }
    return ok
  }
  async function undoQuick(){
    if(!round||!quickUndo||quickDirty.current||!sameJson(round,quickUndo.after))return
    if(await updateQuick(target=>{
      const prior=structuredClone(quickUndo.before)
      prior.revision=target.revision+1
      Object.assign(target,prior)
    },(quickUndo.hole+1)+'번 홀을 저장 전으로 되돌렸습니다.')){
      moveHole(quickUndo.hole);setQuickUndo(undefined)
      await go('live',round.id,true)
    }
  }
  async function changeQuickRates(rates:QuickRates){
    if(!round?.quick||advanceLock.current||createLock.current)return false
    advanceLock.current=true
    setAdvancing(true)
    try{
      let id=round.id
      const ok=await commit(lib=>{
        id=saveQuickRates(lib,round,rates).id
      },round.final?'금액 정정 사본을 만들었습니다. 순액을 확인하고 확정하세요.':'정산 금액을 변경했습니다.')
      if(ok){
        setQuickUndo(undefined)
        if(id!==round.id)await go('result',id,true)
      }
      return ok
    }finally{advanceLock.current=false;setAdvancing(false)}
  }
  async function correctQuick(){
    if(!round?.final||createLock.current)return false
    createLock.current=true
    try{
      const copy=correction(round)
      const ok=await commit(lib=>{
        if(!sameJson(lib.rounds.find(r=>r.id===round.id),round))throw Error('확정본을 다시 확인하세요.')
        lib.rounds.push(copy)
      },'정정 사본을 만들었습니다.')
      if(ok){setQuickUndo(undefined);setPositions(old=>({...old,[copy.id]:0}));await go('live',copy.id,true)}
      return ok
    }finally{createLock.current=false}
  }
  function resetAfterRestore(replaced:boolean){
    setParUndo(undefined);setUndo(undefined);setAppliedUndo(undefined)
    setQuickUndo(undefined);setQuickCopy(undefined)
    // A merge never replaces existing rounds. The per-hole signature protects
    // against stale input without discarding drafts for unchanged rounds.
    if(replaced){setPositions({});resetArchive()}
  }
  function selectHole(value:number){
    void changeScoreView(()=>{moveHole(value);notice(`${value+1}번 홀로 이동했습니다. 저장 전 E는 해당 홀에서 확인하세요.`)})
  }
  function updateDraft(f:(d:Saved)=>void){setSetupActive(true);setDraft(prev=>{const copy=structuredClone(prev);f(copy);return copy})}
  function freshStart(rule=defaults(),p?:Preset,next='live'){
    const d=draft(rule);if(p)d.preset={id:p.id,version:p.revisions.at(-1)!.version}
    const reason=eighteenReason(rule)
    if(reason)d.holes=course(18)
    const size=Math.max(2,...rule.games.flatMap(g=>(g.pair??[]).map(i=>i+1)));while(d.players.length<size)d.players.push({id:uid(),name:'선수 '+(d.players.length+1),handicap:0})
    setDraft(d);setReserve(course(18));setSetupActive(true);setDraftNext(next);setNotation('relative');setCourseNotice(reason?reason+' 규칙에 맞춰 18홀로 설정했습니다.':'');void go('setup',next==='live'?'':next)
  }
  function start(rule=defaults(),p?:Preset,next='live'){cancelPresetRead();if(setupActive){setChoice({kind:'setup',fresh:()=>freshStart(rule,p,next),forPhoto:next==='photo'})}else freshStart(rule,p,next)}
  function reuseRound(copy:Saved){
    if(copy.quick){setQuickCopy(copy);void go('home');return}
    cancelPresetRead()
    const prepare=()=>{
      setDraft(structuredClone(copy))
      setReserve(Array.from({length:18},(_,i)=>({... (copy.holes[i]??{par:4,si:i+1})})))
      setSetupActive(true);setDraftNext('live');setNotation('relative')
      setCourseNotice('이전 구성에서 선택한 항목을 가져왔습니다. 오늘 날짜와 코스·선수·룰을 확인하고 시작하세요. 원래 기록은 유지됩니다.')
      void go('setup')
    }
    if(setupActive)setChoice({kind:'setup',fresh:prepare});else prepare()
  }
  function freshEdit(p?:Preset,setup=false){setPresetId(p?.id??'');setEditBase(p?presetBase(p):undefined);setName(p?.name??'');setRules(structuredClone(p?.revisions.at(-1)?.rules??(setup?newRound.rules:defaults())));from(setup);setRuleReturn(setup?(draftNext==='live'?'':draftNext):'');setRuleActive(true);void go('builder')}
  function edit(p?:Preset,setup=false){cancelPresetRead();if(ruleActive)setChoice({kind:'rule',fresh:()=>freshEdit(p,setup)});else freshEdit(p,setup)}
  async function create(){
    if(createLock.current)return
    const d=structuredClone(newRound);d.title=d.title.trim();d.scores=d.holes.map(()=>d.players.map(()=>null))
    const issues=setupErrors(d);if(Object.keys(issues).length){error(Object.values(issues)[0]);return}
    createLock.current=true
    setCreating(true)
    try {
      if(await commit(lib=>insertRoundOnce(lib,d))){
        setSetupActive(false);setUndo(undefined)
        await go(draftNext as Screen,d.id,true)
      }
    } finally {createLock.current=false;setCreating(false)}
  }
  function discardScoreFailure(){
    if(queue.current===rejectedScoreWrite.current)queue.current=Promise.resolve()
    error('')
  }
  async function changeScore(seat:number,value:number|null|((current:number|null)=>number|null),prerequisite?:Promise<boolean>,expected?:number|null,onFailure?:(reason:string)=>void){
    if(!round)return false;const source='manual';let event:typeof undo
    const write=commit(lib=>{
      const r=lib.rounds.find(r=>r.id===round.id)
      if(!r||r.players[seat]?.id!==round.players[seat].id)throw Error('선수 구성이 변경되었습니다. 최신 스코어카드를 확인하세요.')
      const before=r.scores[h][seat]
      if(expected!==undefined&&before!==expected)throw Error('다른 탭에서 타수가 바뀌었습니다. 내 입력과 저장된 값을 확인하세요.')
      const after=typeof value==='function'?value(before):value
      setScore(r,h,seat,after,source);event={hole:h,seat,before,after,source,roundId:round.id,snapshot:structuredClone(r)}
    },`${h+1}번 홀 · ${round.players[seat].name} 타수를 저장했습니다.`,false,prerequisite,onFailure)
    const operation=queue.current
    const ok=await write
    if(!ok)rejectedScoreWrite.current=operation
    if(ok){setUndo(event);setParUndo(undefined)}return ok
  }
  function openRound(r:Saved,editScores=false){setUndo(undefined);void go(r.final||(!editScores&&storedRoundReport(r)?.complete)?'result':'live',r.id)}
  async function advanceHole(showResult=false){
    if(!round||advanceLock.current||scoreTransitionLock.current)return
    if(courseDirty.current){
      const panel=document.querySelector<HTMLDetailsElement>('details.course-editor')
      if(panel)panel.open=true
      error('코스 변경을 저장하거나 취소한 뒤 홀 점수를 저장하세요.')
      return
    }
    advanceLock.current=true
    const pendingScores=finishScores();setAdvancing(true)
    if(!await pendingScores){advanceLock.current=false;setAdvancing(false);return}
    const id=round.id,at=h,last=at+1===round.holes.length;let saved:typeof parUndo
    try{if(await commit(lib=>{const r=lib.rounds.find(v=>v.id===id);if(!r||r.final)throw Error('수정할 라운드를 확인하세요.');const seats:number[]=[];r.scores[at].forEach((value,seat)=>{if(value===null){seats.push(seat);setScore(r,at,seat,r.holes[at].par,'default-par')}});if(seats.length)saved={roundId:id,hole:at,seats,revision:r.revision,snapshot:structuredClone(r)}},`${at+1}번 홀 점수를 저장했습니다.`)){
      setUndo(undefined);if(saved)setParUndo(saved)
      if(location.hash==='#/live/'+id){if(last||showResult)void go('result',id,true);else moveHole(at+1)}
    }}finally{advanceLock.current=false;setAdvancing(false)}
  }
  async function undoPar(){const undo=parUndo;if(!undo)return
    if(await commit(d=>{const r=d.rounds.find(r=>r.id===undo.roundId);if(!r||r.final||r.revision!==undo.revision||!sameJson(undo.snapshot,r))throw Error('저장 이후 기록이 변경되었습니다. 스코어카드에서 직접 확인하세요.');undo.seats.forEach(seat=>setScore(r,undo.hole,seat,null,'undo-default-par'))},`${undo.hole+1}번 홀의 기본 파 저장을 취소했습니다.`)){setPositions(old=>({...old,[undo.roundId]:undo.hole}));setParUndo(undefined);void go('live',undo.roundId,true)}
  }
  async function importPreset(file: File) {
    const selection = ++presetRead.current
    const current = () => selection === presetRead.current && location.hash === route
    try {
      if (file.size > 100000) throw Error('프리셋 파일이 너무 큽니다.')
      const raw = await file.text()
      if (!current()) return
      const preset = JSON.parse(raw)
      if (preset.format !== 'golf-ledger-preset' || preset.schemaVersion !== 1 || typeof preset.name !== 'string')
        throw Error('프리셋 형식을 확인하세요.')
      validateRules(preset.rules)
      const apply = () => {
        if (!current()) return
        setPresetId('')
        setEditBase(undefined)
        setName(preset.name)
        setRules(preset.rules)
        from(false)
        setRuleReturn('')
        setRuleActive(true)
        void go('builder')
      }
      if (ruleActive) setChoice({kind:'rule', fresh:apply, imported:true})
      else apply()
    } catch (cause) {
      if (current()) error(friendlyError(cause))
    }
  }
  const currentPreset=presetId?db.presets.find(p=>p.id===presetId&&!p.deleted):undefined
  const presetConflict=ready && !!presetId && !presetMatchesBase(currentPreset,editBase)
  async function applyRule(save:boolean,asCopy=false){
    if(ruleSaveLock.current||location.hash!==route)return
    ruleSaveLock.current=true
    setSavingRule(true)
    try{
      const reason=fromSetup&&newRound.holes.length===9?eighteenReason(rules):''
      validateRules(rules,fromSetup?newRound.players.length:8,fromSetup&&!reason?newRound.holes.length:18)
      if(reason&&!window.confirm(reason+' 규칙을 적용하려면 18홀이 필요합니다. 현재 설정을 유지하고 후반 9홀을 추가할까요?'))return
      let saved:Preset|undefined
      if(save&&!await commit(library=>{
        const stored=library.presets.find(p=>p.id===presetId && !p.deleted)
        if(presetId && !asCopy && !presetMatchesBase(stored,editBase))
          throw Error('프리셋이 바뀌었습니다. 내 초안을 사본으로 저장하거나 최신 설정을 여세요.')
        const copyName=asCopy && (name===stored?.name || name===editBase?.name) ? copyPresetName(name) : name
        saved=savePreset(library,copyName,rules,asCopy?undefined:presetId||undefined)
      }))return
      if(reason){
        const next=resizeCourse(newRound.holes,reserve,18)
        setReserve(next.reserve)
        updateDraft(d=>{d.holes=next.holes})
        setCourseNotice(reason+' 규칙에 맞춰 18홀로 전환했습니다. 기존 파와 난도는 유지했습니다.')
      }
      if(fromSetup)updateDraft(d=>{d.rules=structuredClone(rules);if(saved)d.preset={id:saved.id,version:saved.revisions.length};else delete d.preset})
      setRuleActive(false)
      await go(fromSetup?'setup':'presets',fromSetup?ruleReturn:'',true)
    }catch(e){error(friendlyError(e))}
    finally{ruleSaveLock.current=false;setSavingRule(false)}
  }
  const dialog=choice&&<ResumeDialog kind={choice.kind==='setup'?'라운드 설정':'모임 룰'} title={choice.kind==='setup'?newRound.title:name} cancel={()=>setChoice(undefined)} resume={()=>{
    setChoice(undefined)
    if(choice.kind==='rule')void go('builder')
    else {
      const next=choice.forPhoto?'photo':draftNext
      setDraftNext(next)
      void go('setup',next==='live'?'':next)
    }
  }} fresh={()=>{const action=choice.fresh;setChoice(undefined);action()}}/>
  const target=round??current??latest,ledgerTarget=round??resultRound
  const openTask=(task:'photo'|'result')=>{void go(task,(task==='result'?ledgerTarget:target)?.id)}
  const parUndoButton=parUndo&&round&&parUndo.roundId===round.id&&!round.final&&round.revision===parUndo.revision&&sameJson(round,parUndo.snapshot)?<Btn onClick={undoPar}>{parUndo.hole+1}번 홀 기본 파 저장 취소</Btn>:null
  let hero:ReactNode,body:ReactNode,side:ReactNode
  const startedRound=screen==='setup'&&db.rounds.find(r=>r.id===newRound.id)
  if(quickPhotoSetup){
    body=<div className="round-home photo-quick-start">
      <QuickStart photo rounds={db.rounds} archived={archived} clearQuickCopy={()=>setQuickCopy(undefined)} quickStart={next=>startQuick(next,'photo')}/>
    </div>
  }else if(startedRound){
    hero=<Hero label="라운드 준비" title={startedRound.title} detail={startedRound.date}/>
    body=<section className="form-panel"><h2>이미 시작한 라운드입니다</h2><p>기록한 타수에서 이어서 입력하거나 새 라운드를 만드세요.</p>
      <Btn primary onClick={()=>openRound(startedRound)}>라운드 열기</Btn><Btn onClick={()=>freshStart()}>새 라운드 만들기</Btn></section>
  }else if(screen==='setup'){hero=<Hero label="코스와 선수" title={newRound.title||'라운드 준비'} detail={`${newRound.players.length}인 · ${newRound.holes.length}홀`}/>;body=<Setup round={newRound} db={db} update={updateDraft} resize={count=>{const next=resizeCourse(newRound.holes,reserve,count);setReserve(next.reserve);updateDraft(d=>{d.holes=next.holes});setCourseNotice(count===9?'후반 9홀은 초안에 보관했습니다. 다시 18홀로 바꾸면 복구됩니다.':'기존 홀의 파·난도를 유지했습니다. 추가한 홀과 난도 범위를 확인하세요.')}} edit={()=>edit(undefined,true)} start={create} creating={creating} courseNotice={courseNotice}/>}
  if(screen==='builder'){hero=<Hero label={fromSetup?`${newRound.players.length}명 · ${newRound.holes.length}홀에 적용`:'선수 자리로 보관하는 프리셋'} title={name||'모임 룰 만들기'} detail={nameRules(rules)}/>;body=<><p className="save-hint">편집 초안은 이 탭에 보관합니다. {fromSetup?'적용 전까지 라운드 룰은 바뀌지 않습니다.':'기존 라운드의 룰은 바뀌지 않습니다.'}</p><div className="builder-grid" inert={savingRule}><section className="form-panel"><Builder rules={rules} set={r=>{setRuleActive(true);setRules(r)}} context={fromSetup?newRound:undefined}/></section><section className="form-panel rule-preview"><h2>룰 확인</h2><RuleGuide rules={rules} context={fromSetup?newRound:undefined}/><Field label="프리셋 이름" hint={fromSetup?'이번 라운드에만 적용하면 이름이 없어도 됩니다.':undefined}><input value={name} maxLength={80} onChange={e=>{setRuleActive(true);setName(e.target.value)}}/></Field>{presetConflict?<section aria-label="프리셋 편집 충돌">
      <p role="status">{currentPreset?`현재 저장된 프리셋은 ${currentPreset.name} v${currentPreset.revisions.at(-1)!.version}입니다. 이 초안은 사본으로 보관할 수 있습니다.`:'원래 프리셋을 찾을 수 없습니다. 이 초안을 새 프리셋으로 보관할 수 있습니다.'}</p>
      <Btn onClick={()=>applyRule(true,true)}>내 초안을 사본으로 저장</Btn>
      {currentPreset&&<Btn onClick={()=>freshEdit(currentPreset,fromSetup)}>내 초안 버리고 최신 설정 열기</Btn>}
    </section>:<Btn disabled={savingRule||!ready} onClick={()=>applyRule(true)}>프리셋 저장</Btn>}</section></div>{fromSetup&&<div className="page-cta"><Btn primary disabled={savingRule} onClick={()=>applyRule(false)}>이번 라운드에만 적용</Btn></div>}</>}
  if(screen==='presets'){body=<><Presets db={db} commit={commit} start={start} edit={edit} importPreset={importPreset} cancelImport={cancelPresetRead}/>{ruleActive&&<Btn onClick={()=>go('builder')}>작성 중인 룰 이어서 편집</Btn>}</>}
  const rangeRecovery=!!round&&report===null
  if(rangeRecovery && (screen==='live'||screen==='result'||screen==='photo')){
    hero=<Hero label={round.title} title="환산 범위 확인 필요" detail={round.date}/>
    body=<section className="form-panel"><h2>저장된 타수는 그대로 보관되어 있습니다</h2>
      <p>이 기록의 환산값이 계산 가능한 범위를 넘었습니다. 원본을 내려받거나 환산율을 0으로 설정한 사본에서 타수와 게임 포인트를 확인하고 계속 입력하세요.</p>
      <ScoreTable round={round}/>
      <Btn onClick={async()=>{try{download('Notch-range-original.json',exportBackup(await readCurrent()))}catch(e){error(friendlyError(e))}}}>원본 포함 전체 백업 내려받기</Btn>
      <Btn primary disabled={creating} onClick={async()=>{
        if(createLock.current)return
        createLock.current=true;setCreating(true)
        try {
          const copy=makeRangeRecoveryCopy(round)
          if(await commit(lib=>{
            const original=lib.rounds.find(r=>r.id===round.id)
            if(!original||!sameJson(original,round))throw Error('원본이 변경되었습니다. 최신 기록을 다시 확인하세요.')
            return insertRoundOnce(lib,copy)
          },'기존 타수와 엔진을 보존한 복구 사본을 만들었습니다.'))openRound(copy,true)
        } catch(e){error(friendlyError(e))}
        finally{createLock.current=false;setCreating(false)}
      }}>환산율 0으로 복구 사본 만들기</Btn></section>
  }
  if(round?.quick&&!rangeRecovery){
    const canUndo=!round.final&&quickUndo&&sameJson(quickUndo.after,round)
    if(screen==='live'&&!round.final){
      body=<QuickLive key={round.id+':'+h} round={round} h={h} busy={advancing} save={saveQuick}
        undo={canUndo?undoQuick:undefined} dirty={v=>{quickDirty.current=v}} jump={moveHole}
        photo={()=>go('photo',round.id)} result={()=>go('result',round.id)}/>
    }
    if(screen==='result'||screen==='live'&&round.final){
      body=<><QuickResult key={round.id} round={round} saveRates={changeQuickRates} edit={index=>{moveHole(index);void go('live',round.id)}}
        setApplied={apply=>updateQuick(r=>{r.quick!.applied=apply;r.revision++},apply?'경기 후 핸디캡을 적용했습니다.':'핸디캡 적용을 취소했습니다.')}
        finish={()=>updateQuick(finalize,'정산 결과를 확정했습니다.')} correct={correctQuick}/>
        {canUndo&&<Btn onClick={undoQuick}>직전 홀 저장 취소</Btn>}</>
    }
  }
  if(screen==='live'&&round&&!round.quick&&!round.final&&!rangeRecovery){const cell=round.holes[h],missing=round.scores[h].filter(value=>value===null).length;side=<CourseTable round={round} hole={h} select={selectHole} disabled={advancing}/>;hero=<div className="live-position" aria-live="polite"><h2>{String(h+1).padStart(2,'0')}번 홀</h2><span>PAR {cell.par} · 난도 {cell.si} · {round.players.length}인</span><small>{round.title} · 입력 {completedHoles(round)}/{round.holes.length}홀</small></div>;body=<fieldset className="score-entry-fields" disabled={advancing} aria-busy={advancing||scoreTransitioning}><h3>선수별 타수</h3><NotationSelect value={notation} set={value=>{if(value!==notation)void changeScoreView(()=>setNotation(value))}}/><div className="holebar" aria-label="홀 이동">{round.holes.map((_,i)=><button key={i} aria-label={(i+1)+'번 홀'} aria-current={i===h?'step':undefined} onClick={()=>selectHole(i)}>{String(i+1).padStart(2,'0')}</button>)}</div>
    <p id="score-default-help" className="save-hint">{notation==='relative'?'기본 E는 아직 저장하지 않은 파 '+cell.par+'타입니다.':'미입력 타수는 아직 기록되지 않았습니다. 현재 홀의 파는 '+cell.par+'타입니다.'} 홀 번호로 이동하면 입력하지 않은 타수는 빈칸으로 남습니다.</p>
    <fieldset ref={scoreInputs} className="score-rows" aria-label="선수별 타수" disabled={scoreTransitioning}>{round.players.map((p,i)=><ScoreRow key={JSON.stringify([round.id,h,p.id,notation])} round={round} hole={h} seat={i} notation={notation} error={error} focusError={claimScoreErrorFocus} discardFailure={discardScoreFailure}
      appliedUndo={appliedUndo?.roundId===round.id&&appliedUndo.hole===h&&appliedUndo.seat===i?appliedUndo:undefined}
      save={(n,onFailure)=>changeScore(i,n,undefined,round.scores[h][i],onFailure)} change={(n,prerequisite,onFailure)=>changeScore(i,n,prerequisite,undefined,onFailure)}/>)}</fieldset>
    <Btn disabled={!undo||undo.roundId!==round.id||!sameJson(undo.snapshot,round)} onClick={async()=>{if(undo&&await commit(d=>{const r=d.rounds.find(x=>x.id===round.id)!;if(!r||r.final||!sameJson(undo.snapshot,r)||r.scores[undo.hole][undo.seat]!==undo.after)throw Error('이미 변경된 셀입니다.');setScore(r,undo.hole,undo.seat,undo.before,'undo')})){setAppliedUndo(undo);setUndo(undefined);setParUndo(undefined)}}}>직전 입력 복구</Btn>{parUndoButton}
    <div className="mobile-score-table"><ScoreTable round={round}/></div>
    {round.environment==='screen'&&<AssistPanel round={round} hole={h} update={(key,data)=>commit(d=>{const r=d.rounds.find(v=>v.id===round.id)!;if(r.final)throw Error('확정된 라운드입니다.');const record=r.assists??={};record[key]={...(record[key]??{mulligans:0,gimme:false,autoHoleOut:false}),...data};r.revision++},'스크린 보조 기록을 저장했습니다.')}/>}
    {round.rules.games.filter(g=>g.type==='match').map(g=>{
      const names=playerLabels(round),label=gameLabel(round.rules,g,names),multiple=round.rules.games.length>1
      return <Field key={g.id} label={multiple?label+' · 홀 컨시드':games.match+' 홀 컨시드'} hint={multiple?undefined:label}>
        <select value={round.concessions?.[g.id]?.[h+1]??''} onChange={e=>{const v=e.target.value;void commit(d=>setConcession(d.rounds.find(x=>x.id===round.id)!,g.id,h+1,v===''?null:+v))}}><option value="">타수로 판정</option>{g.pair!.map(i=><option key={i} value={i}>{names[i]} 홀 승리</option>)}</select>
      </Field>
    })}
    <CourseEditor key={round.id} round={round} onDirty={dirty=>{courseDirty.current=dirty}} save={draft=>commit(d=>{
      const r=d.rounds.find(x=>x.id===round.id)
      if(!r||r.final)throw Error('코스를 수정할 수 없습니다. 최신 라운드를 확인하세요.')
      r.holes=applyCourse(r.holes,draft);calculate(r);r.revision++
    },'코스를 저장했습니다. 기존 총타는 유지하고 결과를 다시 계산했습니다.')}/>
    <div className="pair">{h+1<round.holes.length&&<Btn onClick={()=>advanceHole(true)}>현재 홀 저장·결과 보기</Btn>}<Btn onClick={()=>go('photo',round.id)}>사진에서 가져오기</Btn></div>
    <Btn onClick={()=>h+1<round.holes.length?selectHole(h+1):go('result',round.id)}>{h+1<round.holes.length?'미입력으로 다음 홀':'미입력 유지·결과 보기'}</Btn>
    <details className="compact-help"><summary>저장·건너뛰기 안내</summary><p>직접 바꾼 타수는 입력을 마치면 저장됩니다. 홀 번호나 ‘미입력으로 다음 홀’로 이동하면 변경하지 않은 E는 미입력으로 남습니다. 마지막 홀에서도 미입력을 유지한 채 결과를 볼 수 있습니다. 홈의 결과 장부는 저장된 값만 조회합니다.</p></details>
    <div className="page-cta">{missing>0&&<p className="save-hint" id="next-hole-effect">저장 전 {missing}명 · 직접 입력한 타수는 먼저 저장하고, 남은 E는 파 {cell.par}타로 채웁니다.</p>}<Btn primary disabled={advancing} onClick={()=>advanceHole()}>{advancing?'저장 중…':h+1<round.holes.length?(missing?'파로 채우고 다음 홀':'다음 홀'):(missing?'파로 채우고 결과 보기':'결과 보기')}</Btn></div></fieldset>}
  if(screen==='result'&&round&&!round.quick&&report){
    const names=playerLabels(round)
    const pending=matchSettlementPending(round,report)
    const matchOnly=round.rules.games.every(g=>g.type==='match')
    const detail=matchOnly?round.rules.games.map(g=>{
      const m=matchProgress(round,g)
      return (round.rules.games.length>1?gameLabel(round.rules,g,names):names[g.pair![0]]+' / '+names[g.pair![1]])+' · 매치 '+(m.played?m.played+'번 홀 '+(m.closed?'종료':'진행 중'):'시작 전')
    }).join(' · '):report.through+'/'+round.holes.length+'홀 타수 반영 · '+nameRules(round.rules)
    hero=<Hero label={round.title+' · '+roundStatus(round)} title={pending?'정산 대기':!report.complete&&report.through===0&&!report.entries.length&&!round.final?'점수 입력 대기':round.rules.games.every(g=>g.type==='stableford')&&!report.entries.length?'스테이블포드 경기점수':round.final?'확정 결과':'결과 검토'} detail={detail}/>;body=<>{!round.final&&<section className="result-actions">{report.complete&&<p className="completion-hint">입력이 완료되었습니다. 아래 계산 근거를 검토한 뒤 결과를 확정하세요.</p>}<Btn primary={!report.complete} onClick={()=>go('live',round.id)}>스코어카드 계속</Btn>{!report.complete&&<><p>아직 확정할 수 없습니다. 남은 타수와 게임 종료 조건을 확인하세요.</p><Btn onClick={()=>{moveHole(Math.max(0,firstMissing(round)));void go('live',round.id)}}>{round.scores.filter(row=>row.includes(null)).length}개 미입력 홀 확인</Btn></>}<Btn primary={report.complete} disabled={!report.complete} onClick={()=>commit(d=>finalize(d.rounds.find(x=>x.id===round.id)!),'결과를 확정했습니다.')}>결과 확정</Btn>{parUndoButton}</section>}{pending&&<p role="status" className="save-hint">{pending}</p>}
    <Standings key={round.id} round={round} totals={report.totals} entries={report.entries} stable={report.stable} showSettlement={!pending||report.entries.length>0}/>
    {matchOutcomeLines(round,names).map((line,i)=><p key={i} className="save-hint">{line}</p>)}

    <ResultShare round={round} report={report}/>
    <details><summary>홀별 계산 근거</summary>{!report.entries.length&&!report.audit.length&&<p>점수가 모두 입력된 첫 홀부터 정산합니다.</p>}{round.holes.map((_,i)=>{const a=report.audit[i],rows=report.entries.filter(e=>e.hole===i+1);if(!a&&!rows.length)return null;return <details key={i}><summary>{i+1}번 홀 · {rows.length}건</summary>{a&&<><div className="table-scroll" tabIndex={0} role="region" aria-label={`${i+1}번 홀 선수별 계산`}><table className="audit-table"><thead><tr><th>선수</th><th>총타</th><th>보정 타수</th></tr></thead><tbody>{round.players.map((p,s)=><tr key={p.id}><th>{names[s]}</th><td>{round.scores[i][s]??'—'}</td><td>{a.net[s]}</td></tr>)}</tbody></table></div><p>게임별 적용 배수와 한도 조정은 아래 근거를 확인하세요.</p>{a.triggers.map(k=><p key={k}>적용 조건 {triggerNames[round.rules.factors.find(f=>f.id===k)?.trigger??'']??'배판 조건'}</p>)}{a.notes.map(n=><p key={n}>{readableReason(n,round.rules,'note')}</p>)}{!!a.discarded.length&&<p>마지막 홀 다음 배판 종료</p>}</>}{rows.map((e,k)=><Row key={k} label={names[e.from]+' → '+names[e.to]+' · '+entryReason(e,round.rules,names,true)} value={e.points+' P'}/>)}</details>})}</details>
    {round.final&&<Btn onClick={async()=>{const r=correction(round);if(await commit(d=>d.rounds.push(r)))openRound(r,true)}}>정정 사본 만들기</Btn>}{!pending&&<Row label="장부 순합" value={report.totals.reduce((a,b)=>a+b,0)+' P'}/>}</>}
  if(screen==='history'){hero=<Hero label="보관된 라운드" title={`${db.rounds.length}개 기록`} detail="원본과 정정 이력을 함께 확인하세요."/>;body=<History archived={archived} archive={archive} db={db} reuse={reuseRound} returnFocus={returnPosition.current?.focus} openRound={openRound} start={()=>start()} backup={()=>go('backup')} stats={()=>go('stats')}/>}
  if(screen==='backup'){hero=<Hero label="기기 이동" title="기록 백업" detail="라운드·프리셋·확정 장부를 안전하게 보관하세요."/>;body=<Backup onRestored={resetAfterRestore} db={db} commit={commit} error={error}/>}
  if(screen==='stats'){hero=<Hero label="확정 기록" title="전체 참가자 통계" detail="정정 사본은 중복 집계하지 않습니다."/>;body=<Stats rounds={db.rounds} openRound={openRound}/>}
  if(screen==='help'){body=<Help backup={()=>go('backup')} reload={async()=>{if(await canLeave())location.reload()}}/>}
  const photoRound=retainedPhotoRound?.id===roundId ? retainedPhotoRound : round?.final ? undefined : round
  if(screen==='photo'&&photoRound&&(!rangeRecovery||retainedPhotoRound?.id===roundId)){
    hero=<Hero label="사진 점수 교정" title={photoRound.title} detail={photoRound.quick?'선택한 타수와 파 변경의 영향을 확인한 뒤 적용하세요.':'원본을 확인하고 선택한 셀만 적용하세요.'}/>
    body=<Photo key={photoRound.id} initialRound={photoRound} latest={round} onRetain={review=>{
      photoDirty.current=!!review
      setRetainedPhotoRound(review)
    }} onCancel={()=>round?go(round.final?'result':'live',round.id):go('history')} onApply={async(cells,expected,unverified)=>{
      const ok=await commit(d=>{
        const target=d.rounds.find(item=>item.id===photoRound.id)
        requirePhotoTarget(target,expected)
        for(const cell of cells){
          if(cell.par!==undefined&&target.holes[cell.hole].par!==cell.par){
            if(target.quick)updateQuickPar(target,cell.hole,cell.par)
            else{target.holes[cell.hole].par=cell.par;target.revision++}
          }
          setScore(target,cell.hole,cell.seat,cell.value,cell.source)
        }
        if(target.quick)for(const {hole,seat} of unverified??[]){
          if(target.scores[hole][seat]===null)setScore(target,hole,seat,null,'photo-unverified')
        }
      })
      if(ok){photoDirty.current=false;void go('live',photoRound.id,true)}
      return ok
    }}/>
  }
  if((screen==='photo'||screen==='result')&&!body){
    const photo=screen==='photo',options=db.rounds.slice().reverse().filter(r=>!photo||!r.final),locked=photo&&round?.final
    body=<section className="form-panel">
      <h2>{locked?'확정된 라운드':roundId&&!round?'라운드를 찾을 수 없습니다':options.length?'라운드를 선택하세요':photo?'교정할 라운드가 필요합니다':'아직 결과 장부가 없습니다'}</h2>
      <p>{locked?round.title+'의 점수를 고치려면 정정 사본을 만드세요.':photo?'사진의 점수를 연결할 코스와 선수를 먼저 정하세요.':'라운드를 만들고 점수를 입력하면 이곳에서 선수별 포인트와 계산 근거를 볼 수 있습니다.'}</p>
      {locked&&<Btn primary onClick={async()=>{const copy=correction(round);if(await commit(d=>d.rounds.push(copy)))void go('photo',copy.id)}}>정정 사본에서 사진 교정</Btn>}
      {options.map(r=><Btn key={r.id} onClick={()=>go(screen,r.id)}>{r.title} · {r.date} · {roundStatus(r)}</Btn>)}
      {photo?<section className="photo-modes" aria-labelledby="photo-modes-title">
        <h3 id="photo-modes-title">새 라운드로 사진 교정</h3>
        <p>정산 방식을 선택하세요. 라운드를 시작하면 사진 선택 화면이 열립니다.</p>
        <div>
          <button type="button" id="photo-quick" className={locked?'':'primary'} onClick={()=>go('setup','quick-photo')}>간편 경기 · 원화</button>
          <button type="button" id="photo-advanced" onClick={()=>start(defaults(),undefined,'photo')}>고급 경기 · 포인트</button>
        </div>
      </section>:<>
        <Btn primary onClick={()=>start(defaults(),undefined,'result')}>새 라운드로 장부 시작</Btn>
        {!db.rounds.length&&<Btn onClick={()=>go('backup')}>백업에서 라운드 복원</Btn>}
      </>}
    </section>
  }
  if(!body&&ready)body=<><p>이 주소에서 열 수 있는 라운드가 없습니다.</p><Btn onClick={()=>go('history')}>기록 보기</Btn></>
  if(screen==='home')return <><RoundHome archive={archive} archived={archived} quickStart={startQuick} quickCopy={quickCopy} clearQuickCopy={()=>setQuickCopy(undefined)} brand={<Brand/>} rounds={db.rounds} ready={ready} error={err} notice={note} retry={loadError?load:undefined} start={()=>start()} openRound={openRound} presets={()=>go('presets')} history={()=>go('history')} photo={r=>void go('photo',r?.id)} result={r=>void go('result',r?.id)} help={()=>go('help')} draftTitle={setupActive?newRound.title||'새 라운드 설정':undefined} resumeDraft={()=>go('setup',draftNext==='live'?'':draftNext)} positions={positions}/>{dialog}</>
  const active=screen==='setup'?'live':screen==='builder'?'presets':['backup','stats'].includes(screen)?'history':screen
  const showTabs=['history','stats','presets','backup','help'].includes(screen)
  const actions=[{key:'home',label:'라운드 홈',run:()=>go('home')},{key:'live',label:'스코어카드',destination:destinationTitle(target),run:()=>target?openRound(target,true):start()},{key:'presets',label:'프리셋',run:()=>go('presets')},{key:'photo',label:'사진 교정',destination:destinationTitle(target),run:()=>openTask('photo')},{key:'result',label:'결과 장부',destination:destinationTitle(ledgerTarget),run:()=>openTask('result')},{key:'history',label:'라운드 기록',run:()=>go('history')},{key:'help',label:'설치·도움말',run:()=>go('help')}]
  return <div className={'screen-layout view-'+screen}><aside className="home-rail" aria-label="화면 탐색"><a className="home-brand" href="#/home" aria-label="Notch 홈"><Brand/></a>{actions.map(item=><button key={item.key} aria-current={item.key===active?'page':undefined} aria-label={item.label} aria-describedby={item.destination?'rail-'+item.key:undefined} onClick={item.run}>{item.label}{item.destination&&<span className="sr-only" id={'rail-'+item.key}>{item.destination}</span>}</button>)}</aside><main className="screen-main"><header className="screen-heading"><button className="back" aria-label="이전 화면" onClick={back}>‹</button><h1 tabIndex={-1}>{pageTitle}</h1><a className="mobile-home-link" href="#/home" aria-label="Notch 홈">홈</a><RouteMenu key={route} actions={actions}/></header>{err&&<p ref={errorBox} tabIndex={-1} className="error" role="alert">{err}</p>}
    {loadError&&!ready?<section className="form-panel"><h2>기록을 열지 못했습니다</h2><p>브라우저의 사이트 저장 허용 여부를 확인하세요. 기존 데이터는 삭제하지 마세요.</p><Btn primary onClick={load}>다시 시도</Btn></section>:<div className={side?'screen-split':'screen-content'}>{side}<div className="screen-work">{hero}{round&&(screen==='photo'||screen==='result')&&<Btn onClick={()=>go(screen)}>다른 라운드 선택</Btn>}{ready?<ResultSource.Provider value={resultSource}>{body}</ResultSource.Provider>:<p role="status">기록을 여는 중…</p>}</div></div>}
    <output aria-live="polite">{note}</output>{showTabs&&<nav className="screen-nav" aria-label="주요 메뉴"><button onClick={()=>go('home')}><i className="icon-home"/>라운드</button><button aria-current={active==='presets'?'page':undefined} onClick={()=>go('presets')}><i className="icon-presets"/>프리셋</button><button aria-current={active==='history'?'page':undefined} onClick={()=>go('history')}><i className="icon-history"/>라운드 기록</button></nav>}</main>{dialog}</div>
}
createRoot(document.getElementById('root')!).render(<RecoveryBoundary><App/></RecoveryBoundary>)
