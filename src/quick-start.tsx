import {useEffect,useId,useRef,useState,type FormEvent} from 'react'
import {defaults} from './engine'
import {QUICK_ENGINE} from './quick-engine'
import {normalizedName} from './player-names'
import {priceFields,parseQuickRate as amount} from './quick-rates'
import type {Saved} from './records'
import {defaultQuickRates,localDate} from './ux'
import {loadDraft,saveDraft} from './drafts'

const lengths=[3,6,9,18]
const aliases=Array.from('ABCDEFGH')
type PriceKey=(typeof priceFields)[number][0]
type Draft={
  title:string,environment:'field'|'screen',size:number,count:number,names:string[],
  prices:Record<PriceKey,string>,course:Saved['holes']
}
type Props={
  rounds:Saved[], archived:ReadonlySet<string>, current?:Saved, quickCopy?:Saved, clearQuickCopy:()=>void,
  quickStart:(round:Saved)=>Promise<boolean>, photo?:boolean
}
const draftKey='quick-start-v1'
const grouped=(amount:number)=>amount.toLocaleString('ko-KR')
function validDraft(d:Draft){
  return d&&typeof d.title==='string'&&d.title.length<=80&&['field','screen'].includes(d.environment)
    &&Number.isInteger(d.size)&&d.size>=2&&d.size<=8&&lengths.includes(d.count)
    &&Array.isArray(d.names)&&d.names.length===8&&d.names.every(v=>typeof v==='string'&&v.length<=40)
    &&d.prices&&priceFields.every(([key])=>typeof d.prices[key]==='string'&&d.prices[key].length<=40)
    &&Array.isArray(d.course)&&(!d.course.length||lengths.includes(d.course.length))
    &&d.course.every(h=>h&&[3,4,5].includes(h.par)&&Number.isInteger(h.si)&&h.si>=1&&h.si<=d.course.length)
    &&new Set(d.course.map(h=>h.si)).size===d.course.length
}
function blank():Draft{
  return {title:'',environment:'field',size:4,count:18,names:[...aliases],course:[],
    prices:{unit:grouped(defaultQuickRates.unit),birdie:grouped(defaultQuickRates.birdie),near:grouped(defaultQuickRates.near),handicap:grouped(defaultQuickRates.handicap)}}
}
function copyFrom(round:Saved):Draft{
  const q=round.quick!
  return {
    title:/^\d{4}-\d{2}-\d{2} 라운드 \d+$/.test(round.title)?'':round.title,
    environment:round.environment??'field',size:round.players.length,count:round.holes.length,
    names:aliases.map((alias,i)=>round.players[i]?.name??alias),
    course:round.holes.map(({par,si})=>({par,si})),
    prices:{unit:grouped(q.unit),birdie:grouped(q.birdie),near:grouped(q.near),handicap:grouped(q.handicap)}
  }
}
function nextTitle(date:string,rounds:Saved[]){
  const titles=new Set(rounds.filter(r=>r.date===date).map(r=>r.title))
  let n=1
  while(titles.has(date+' 라운드 '+n))n++
  return date+' 라운드 '+n
}

// A small original putting green illustration, separate from the unchanged Notch mark.
export function Green(){
  return <svg className="course-illustration" viewBox="0 0 164 92" fill="none" aria-hidden="true">
    <path d="M0 85C42 68 55 40 103 46c20 2 43-9 61-23v69H0Z" fill="#417757"/>
    <path d="M0 87C58 48 93 79 164 40v52H0Z" fill="#6D9B65"/>
    <path d="M15 92c19-13 62-20 104-13 19 3 35 0 45-4v17Z" fill="#87B373"/>
    <path d="M48 73c-8-6 31-20 61-19 41 1 44 10 27 15-19 6-78 12-88 4Z" fill="#B8E875"/>
    <ellipse cx="103" cy="64" rx="6.6" ry="2" fill="#124B38"/>
    <path d="M103 64V11" stroke="white" strokeLinecap="round" strokeWidth="2.5"/>
    <path d="M104 11l29 9-29 10Z" fill="#F9CC67"/>
    <circle cx="77" cy="68" r="3.6" fill="white"/>
  </svg>
}

export function QuickStart({rounds,archived,current,quickStart,quickCopy,clearQuickCopy,photo=false}:Props){
  const id=useId()
  const [data,setData]=useState<Draft>(()=>loadDraft<Draft>(draftKey,validDraft)??blank())
  const [expanded,setExpanded]=useState(false)
  const [customize,setCustomize]=useState(false)
  const [undo,setUndo]=useState<Draft>()
  const [pending,setPending]=useState(false)
  const [failed,setFailed]=useState(false)
  const [draftWarning,warn]=useState(false)
  const form=useRef<HTMLFormElement>(null)
  const launching=useRef(false)
  const appliedCopy=useRef<Saved|undefined>(undefined)
  const recent=[...rounds].reverse().find(r=>r.engine===QUICK_ENGINE&&!!r.quick&&(r.final||!archived.has(r.id)))
  const open=!current||expanded
  const launchLabel=data.count+'홀 시작'+(photo?' · 사진 교정':'')
  function update(next:Draft){
    setData(next);setFailed(false);setUndo(undefined)
    warn(!saveDraft(draftKey,next))
  }
  function loadConfiguration(round:Saved){
    update(copyFrom(round));setUndo(data);setExpanded(true);setCustomize(false)
  }
  useEffect(()=>{
    if(!quickCopy?.quick||quickCopy===appliedCopy.current)return
    appliedCopy.current=quickCopy
    loadConfiguration(quickCopy)
    clearQuickCopy()
    requestAnimationFrame(()=>form.current?.focus())
  },[quickCopy])
  const names=data.names.slice(0,data.size).map((n,i)=>normalizedName(n)||aliases[i])
  const repeated=names.map(n=>names.filter(x=>x===n).length>1)
  const prices={unit:amount(data.prices.unit),birdie:amount(data.prices.birdie),near:amount(data.prices.near),handicap:amount(data.prices.handicap)}
  const invalid=repeated.some(Boolean)||Object.values(prices).some(n=>!Number.isFinite(n))
  const holes=Array.from({length:data.count},(_,i)=>({
    par:data.course[i]?.par??4,si:data.count===data.course.length?data.course[i].si:i+1
  }))
  const holeTotal=holes.reduce((s,h)=>s+h.par,0)
  const setPrice=(key:PriceKey,value:string)=>update({...data,prices:{...data.prices,[key]:value}})
  async function begin(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(launching.current)return
    if(invalid){form.current?.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus();return}
    launching.current=true;setPending(true);setFailed(false)
    try{
      const date=localDate()
      const next:Saved={
        id:crypto.randomUUID(),engine:QUICK_ENGINE,title:data.title.trim()||nextTitle(date,rounds),
        environment:data.environment,date,revision:0,events:[],rules:defaults(),
        players:names.map(name=>({id:crypto.randomUUID(),name,handicap:0})),holes,
        scores:holes.map(()=>names.map(()=>null)),
        quick:{...prices,applied:false,nearest:{},autoPar:{},blocked:{}}
      }
      if(await quickStart(next)){
        saveDraft(draftKey,undefined)
        setData(blank());setExpanded(false);setUndo(undefined)
      }else setFailed(true)
    }catch{setFailed(true)}
    finally{launching.current=false;setPending(false)}
  }

  return <>
    {current&&<button type="button" className="quick-toggle" aria-expanded={open} aria-controls={id} onClick={()=>setExpanded(!expanded)}>
      간편 경기 · 원화 시작 <span aria-hidden="true">{open?'−':'+'}</span>
    </button>}
    <form ref={form} id={id} hidden={!open} className="quick-start" tabIndex={-1} aria-label="간편 정산" onSubmit={begin}
      onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing&&event.target instanceof HTMLInputElement){event.preventDefault();event.target.blur()}}}>
      <div className="round-panel quick-heading">
        <div><h2>간편 경기 · 원화</h2><p>{photo?'시작 후 사진을 선택하세요.':'스트로크 정산'}</p></div><Green/>
      </div>
      <fieldset className="quick-fields" disabled={pending}>
        {undo?<div className="q-copy"><span role="status">이전 구성만 불러왔습니다. 점수는 새로 기록합니다.</span><button type="button" onClick={()=>update(undo)}>되돌리기</button></div>
          :recent&&<button className="q-reuse" type="button" onClick={()=>loadConfiguration(recent)}>최근 구성 불러오기 <span>{recent.players.length}명 · {recent.holes.length}홀</span></button>}
        <div className="q-pickers">
          <label className="q-control">참가 인원
            <select aria-label="참가 인원" value={data.size} onChange={e=>update({...data,size:+e.target.value})}>
              {[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}명</option>)}
            </select>
          </label>
          <div className="q-control" role="group" aria-label="홀 수">홀 수
            <div className="q-segment">{lengths.map(n=><button key={n} type="button" aria-pressed={data.count===n} onClick={()=>update({...data,count:n})}>{n}홀</button>)}</div>
          </div>
        </div>
        <div>
          <div className="q-caption"><b>선수 이름</b><button className="q-course" type="button" aria-expanded={customize} aria-controls={id+'-more'} onClick={()=>setCustomize(!customize)}>
            {data.environment==='field'?'필드':'스크린'} · 코스 설정 <span aria-hidden="true">{customize?'▴':'▾'}</span>
          </button></div>
          <div className="q-names" data-size={data.size}>
            {names.map((_,i)=><input key={i} type="text" aria-label={i+1+'번 선수 이름'} placeholder={aliases[i]} maxLength={40}
              aria-invalid={repeated[i]||undefined} aria-describedby={repeated[i]?id+'-duplicate':undefined}
              value={data.names[i]} onFocus={e=>e.target.select()} onChange={e=>update({...data,names:data.names.map((v,j)=>j===i?e.target.value:v)})}/>)}
          </div>
          {repeated.some(Boolean)&&<p className="q-error" id={id+'-duplicate'} role="alert">선수 이름이 겹칩니다. 구분할 별칭을 입력하세요.</p>}
          <div className="q-more" hidden={!customize} id={id+'-more'}>
            <label className="q-control">코스 이름 (선택)<input placeholder="날짜와 순번으로 자동 저장" maxLength={80} value={data.title} onChange={e=>update({...data,title:e.target.value})}/></label>
            <div className="q-segment" role="group" aria-label="경기 장소">{(['field','screen'] as const).map(env=><button type="button" key={env} aria-pressed={env===data.environment} onClick={()=>update({...data,environment:env})}>{env==='field'?'필드':'스크린'}</button>)}</div>
            <p>{data.course.length?'이전 코스의 파를 유지합니다. 추가 홀은 파4입니다.':'파4로 시작하고 홀마다 변경할 수 있습니다.'}</p>
          </div>
          {!customize&&data.title&&<p className="q-title">{data.title}</p>}
        </div>
        <div className="q-pricing">
          <div className="q-caption"><b>정산 금액</b><span>0원인 항목은 지급하지 않습니다</span></div>
          <div className="q-prices">{priceFields.map(([key,label,off])=>{
            const price=prices[key],ok=Number.isFinite(price),description=id+'-'+key
            return <div className="q-control" key={key}><label htmlFor={description}>{label}</label>
              <div className="q-money"><input id={description} maxLength={40} inputMode="numeric" autoComplete="off"
                value={data.prices[key]} aria-invalid={!ok||undefined} aria-describedby={(!ok||price===0)?description+'-hint':id+'-terms'}
                onChange={e=>setPrice(key,e.target.value)} onFocus={e=>e.target.select()}
                onBlur={()=>{if(ok&&data.prices[key]!==grouped(price))setPrice(key,grouped(price))}}/>
                <span>원</span>
              </div>
              {!ok?<span id={description+'-hint'} className="q-error">0~9,999,999원 사이 정수를 입력하세요.</span>
                :price===0?<span id={description+'-hint'} className="q-off">{off}</span>:null}
            </div>
          })}</div>
          <p id={id+'-terms'}>보너스는 상대 한 명당, 핸디캡은 총타 차이 1타당 금액입니다.</p>
        </div>
        <div className="q-preview" aria-live="polite">{invalid?'이름과 금액을 확인하세요.':<>
          <span>파4에서 나만 버디, 나머지는 파</span>
          <strong>{grouped((prices.unit*2+prices.birdie)*(data.size-1))}원</strong>
        </>}</div>
        <div className="q-launch">
          <button className="q-go" type="submit" aria-label={launchLabel} aria-disabled={invalid||pending}>
            {pending?'저장 중…':launchLabel}<span aria-hidden="true">→</span>
          </button>
        </div>
        {failed&&<p className="q-error" role="alert">경기를 시작하지 못했습니다. 설정을 확인하고 다시 시도하세요.</p>}
        {draftWarning&&<p className="q-error" role="alert">설정 초안을 저장할 수 없습니다. 이 화면을 벗어나면 입력값이 사라집니다.</p>}
        <details className="q-rules">
          <summary>정산 규칙과 예시 계산</summary>
          <p>{data.size}명 · {data.count}홀 · 파 합계 {holeTotal}. 각 홀에서 실제 타수를 기록합니다.</p>
          <p>버디는 정산할 때만 1타 더 줄이고 고정 보너스를 더합니다. 위 예시는 일반 홀에서 1타당 금액의 두 배와 보너스를 나머지 {data.size-1}명에게 각각 받는 경우입니다.</p>
          <p>파4에서 A가 이글 2타, B가 버디 3타라면 B만 1타를 더 빼서 정산 타수는 2타로 같습니다. {Number.isFinite(prices.birdie)&&prices.birdie>0?'A가 B에게 버디 보너스 '+grouped(prices.birdie)+'원을 줍니다.':'두 선수 사이에 타차로 주고받을 금액은 없습니다.'}</p>
          <p>버디 보너스가 0원이어도 버디 1타 보정과 다음 홀 2배는 유지됩니다.</p>
          <p>버디가 있거나 파3에서 5타, 파4에서 7타, 파5에서 8타 이상이면 다음 홀은 2배입니다. 조건이 겹쳐도 최대 2배이며 보너스는 그대로입니다.</p>
          <p>파3에서 티샷으로 그린에 올린 사람 중 핀에 가장 가까운 한 명을 니어리스트로 선택합니다. 해당자가 없으면 건너뜁니다. 버디와 함께 받을 수 있습니다.</p>
          <p>경기 후 핸디캡을 적용하면 총타가 적은 사람이 많은 사람에게 타수 차이만큼 지급합니다. 0원으로 설정하면 적용하지 않습니다.</p>
        </details>
      </fieldset>
    </form>
  </>
}
