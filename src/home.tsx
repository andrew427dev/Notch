import {useState,type ReactNode} from 'react'
import {homeTargets} from './home-archive'
import type {Saved} from './records'
import {Btn} from './fields'
import {roundStatus,roundComplete,currentHole,settlementLabel} from './ux'
import {Green,QuickStart} from './quick-start'
import './home.css'

type Props = {
  brand:ReactNode; rounds:Saved[]; ready:boolean; error:string; notice:string
  start:()=>void; openRound:(round:Saved)=>void; presets:()=>void; history:()=>void; photo:(round?:Saved)=>void; result:(round?:Saved)=>void
  archive:(round:Saved)=>void; archived:ReadonlySet<string>
  help:()=>void;retry?:()=>void;draftTitle?:string;resumeDraft:()=>void;positions:Record<string,number>
  quickStart:(round:Saved)=>Promise<boolean>;quickCopy?:Saved;clearQuickCopy:()=>void
}
const iconPaths={
  sliders:'M4 7h5m4 0h7M4 17h10m4 0h2M9 4v6m8 4v6',
  photo:'M3 8a2 2 0 0 1 2-2h3l2-3h4l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  result:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h6',
  presets:'M5 3h14v18l-7-5-7 5ZM9 8h6m-3-3v6',
  history:'M4 5v5h5M4 10a8.5 8.5 0 1 1 1 7M12 7v5l3 2',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1',
  home:'M3 10l9-7 9 7v11h-6v-7H9v7H3Z',
  card:'M3 5h18v14H3Zm0 5h18m-12 0v9m6-9v9'
}
function Icon({name}:{name:keyof typeof iconPaths}){
  return <svg className="home-symbol" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths[name]}/></svg>
}
export function RoundHome({brand,rounds,archive,archived,ready,error,notice,start,openRound,presets,history,photo,result,help,retry,draftTitle,resumeDraft,positions,quickStart,quickCopy,clearQuickCopy}:Props){
  const {current,latest,resultRound}=homeTargets(rounds,archived)
  const [selected,setSelected]=useState('')
  // Limit the home picker to recent records even on devices with large backups.
  // A user-selected result may differ from the round being scored or photographed.
  const options:Saved[]=resultRound?[resultRound]:[]
  for(let i=rounds.length-1;i>=0&&options.length<10;i--){
    const r=rounds[i]
    if(r!==resultRound&&(r.final||!archived.has(r.id)))options.push(r)
  }
  const target=options.find(r=>r.id===selected)??resultRound
  const openResult=()=>result(target)
  const openPhoto=()=>photo(current??latest)
  const unfinished=current?.scores.findIndex(row=>row.includes(null))??-1
  const complete=current?.scores.filter(row=>row.every(value=>value!==null)).length??0
  const status=current?roundStatus(current):undefined
  const needsRangeRecovery=status==='환산 범위 확인 필요'
  const reviewReady=current&&!needsRangeRecovery?roundComplete(current):false
  const resumeHole=current?currentHole(current,positions)+1:1
  const date=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date())
  const brandLink=<a className="home-brand" href="#/home" aria-label="Notch 홈">{brand}</a>
  const resume=()=>current&&openRound(current)
  const photoHint=current?current.title:latest?latest.title+' · 확정본 확인':'라운드 설정 후 사진 교정'
  return <div className="round-home">
    <aside className="home-rail" aria-label="라운드 메뉴">{brandLink}
      <a href="#/home" aria-current="page"><Icon name="home"/>라운드 홈</a>
      <Btn onClick={current?resume:start}><Icon name="card"/>스코어카드</Btn>
      <Btn onClick={presets}><Icon name="presets"/>프리셋</Btn>
      <button type="button" onClick={openPhoto} aria-describedby="home-photo-caption"><Icon name="photo"/>사진 교정</button>
      <button type="button" onClick={openResult} aria-label={target?'선택한 경기 결과 장부':'결과 장부'} aria-describedby={target?'home-result-caption':undefined}><Icon name="result"/>결과 장부</button>
      <Btn onClick={history}><Icon name="history"/>라운드 기록</Btn>
      <Btn onClick={help}><Icon name="help"/>설치·도움말</Btn>
    </aside>
    <main className="home"><div className="home-inner">
      <header className="home-heading">{brandLink}<p>{date}</p>
        <h1 tabIndex={-1}>나의 라운드</h1>
        {ready&&<div className="home-advanced">
          <button type="button" onClick={start}><Icon name="sliders"/>고급 경기 · 포인트</button>
        </div>}
      </header>
      {error&&<p className="error" role="alert">{error}</p>}
      {!ready?retry?<section className="form-panel"><h2>기록을 열지 못했습니다</h2><p>사이트 저장 허용 여부를 확인하세요. 기존 사이트 데이터는 삭제하지 마세요.</p><Btn primary onClick={retry}>다시 시도</Btn></section>:<p role="status">기록을 여는 중…</p>:<>
        {draftTitle&&<section className="draft-resume"><span>작성 중 · {draftTitle}</span><Btn onClick={resumeDraft}>라운드 설정 이어서 작성</Btn></section>}
        <div className="home-columns"><section className="home-round">
          <QuickStart rounds={rounds} archived={archived} current={current} quickCopy={quickCopy} clearQuickCopy={clearQuickCopy} quickStart={quickStart}/>
          {current&&<article className="round-panel resume-panel">
            <Green/>
            <div className="resume-meta">
              <small>{status} · {settlementLabel(current)}</small>
              <button type="button" className="home-archive" onClick={()=>archive(current)}>홈에서 보관</button>
            </div>
            <h2>{current.title}</h2>
            <p>{current.environment==='screen'?'스크린':current.environment==='field'?'필드':'환경 미기록'} · {current.date} · {current.players.length}명 · {current.holes.length}홀</p>
            <div className="hole-summary"><div><strong>{String(unfinished<0?current.holes.length:resumeHole).padStart(2,'0')}</strong> / {current.holes.length}홀</div>
              <div className="hole-strip" aria-hidden="true">{current.scores.map((row,i)=><i key={i} className={row.every(n=>n!==null)?'done':i===unfinished?'next':''}/>)}</div>
              <span>{complete}개 홀 입력 완료</span></div>
            <Btn primary onClick={resume}>{needsRangeRecovery?'환산 범위 확인':reviewReady?'결과 검토·확정':resumeHole+'번 홀 이어서 입력'}</Btn>
          </article>}
        </section>
        <div className="home-utilities">
          <section className="home-quick" data-result={!!target} aria-label="빠른 시작"><h2>빠른 시작</h2>
            <button type="button" onClick={openPhoto} aria-label="사진 교정 시작" aria-describedby="home-photo-caption"><Icon name="photo"/><span>사진 교정<small id="home-photo-caption">{photoHint}</small></span></button>
            {!target&&<button type="button" onClick={openResult} aria-label="결과 장부" className="home-ledger"><Icon name="result"/><span>결과 장부<small>선수별 정산과 계산 근거</small></span></button>}
            <button type="button" onClick={presets} aria-label="나만의 프리셋" className="home-presets"><Icon name="presets"/><span>나만의 프리셋<small>저장한 모임 룰</small></span></button>
          </section>
          {target&&<section className="home-recent" aria-label="경기 결과">
            <h2>{target===resultRound?'최근 결과':'선택한 결과'}</h2>
            {options.length>1&&<label className="q-control">결과를 볼 경기
              <select aria-label="결과를 볼 경기" value={target.id} onChange={e=>setSelected(e.target.value)}>
                {options.map((r,index)=><option value={r.id} key={r.id}>{index+1}. {r.title} · {r.date} · {r.final?'확정':'미확정'}{r.previous?' · 정정판':''}</option>)}
              </select>
            </label>}
            <button type="button" onClick={openResult} aria-label="결과 장부" aria-describedby="home-result-caption">
              <span id="home-result-caption"><b>{target.title}</b><small>{target.date} · {target.holes.length}홀 · {target.players.length}명 · {settlementLabel(target)} · {roundStatus(target)}{target.previous?' · 정정판':''}</small></span>
              <strong>결과 장부</strong>
            </button>
            {options.length===10&&<button type="button" className="home-all-results" onClick={history}>전체 경기에서 찾기</button>}
          </section>}
          <p className="storage-note">현재 브라우저·이 주소에 저장됩니다. 기기 이동 전 라운드 기록에서 백업하세요.</p>
          <button className="home-help" type="button" onClick={help}>설치·도움말</button>
        </div></div></>}
      {notice&&<output aria-live="polite">{notice}</output>}
    </div><nav aria-label="주요 메뉴"><a href="#/home" aria-current="page"><i className="icon-home"/>라운드</a>
      <button onClick={presets}><i className="icon-presets"/>프리셋</button><button onClick={history}><i className="icon-history"/>라운드 기록</button></nav></main>
  </div>
}
