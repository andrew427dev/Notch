import type {ReactNode} from 'react'
import type {Saved} from './records'
import {Btn} from './fields'
import {roundStatus,roundComplete,currentHole} from './ux'
import './home.css'

type Props = {
  brand:ReactNode; rounds:Saved[]; ready:boolean; error:string; notice:string
  start:()=>void; openRound:(round:Saved)=>void; presets:()=>void; history:()=>void; photo:()=>void; result:()=>void
  help:()=>void;retry?:()=>void;draftTitle?:string;resumeDraft:()=>void;positions:Record<string,number>
}

export function RoundHome({brand,rounds,ready,error,notice,start,openRound,presets,history,photo,result,help,retry,draftTitle,resumeDraft,positions}:Props){
  const newest=[...rounds].reverse()
  const current=newest.find(round=>!round.final)
  const latest=newest.find(round=>round.id!==current?.id)
  const unfinished=current?.scores.findIndex(row=>row.includes(null))??-1
  const complete=current?.scores.filter(row=>row.every(value=>value!==null)).length??0
  const status=current?roundStatus(current):undefined
  const needsRangeRecovery=status==='환산 범위 확인 필요'
  const reviewReady=current&&!needsRangeRecovery?roundComplete(current):false
  const resumeHole=current?currentHole(current,positions)+1:1
  const date=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date())
  const brandLink=<a className="home-brand" href="#/home" aria-label="Notch 홈">{brand}</a>
  const resume=()=>current&&openRound(current)
  const photoHint=current?'스코어카드 원본 확인':'라운드 설정 후 사진 교정'
  return <div className="round-home">
    <aside className="home-rail" aria-label="라운드 메뉴">{brandLink}
      <a href="#/home" aria-current="page">라운드 홈</a>
      <Btn onClick={current?resume:start}>스코어카드</Btn><Btn onClick={presets}>프리셋</Btn>
      <Btn onClick={photo}>사진 교정</Btn><Btn onClick={result}>결과 장부</Btn><Btn onClick={history}>라운드 기록</Btn><Btn onClick={help}>설치·도움말</Btn>
    </aside>
    <main className="home"><div className="home-inner">
      <header className="home-heading">{brandLink}<p>{date}</p><h1 tabIndex={-1}>나의 라운드</h1></header>
      {error&&<p className="error" role="alert">{error}</p>}
      {!ready?retry?<section className="form-panel"><h2>기록을 열지 못했습니다</h2><p>사이트 저장 허용 여부를 확인하세요. 기존 사이트 데이터는 삭제하지 마세요.</p><Btn primary onClick={retry}>다시 시도</Btn></section>:<p role="status">기록을 여는 중…</p>:<>
        {draftTitle&&<section className="draft-resume"><span>작성 중 · {draftTitle}</span><Btn onClick={resumeDraft}>라운드 설정 이어서 작성</Btn></section>}
        <div className="home-columns"><section className="home-round">
          <article className="round-panel">
            <small>{current?status+' / '+(current.environment==='screen'?'스크린':current.environment==='field'?'필드':'환경 미기록'):'첫 티샷 전'}</small>
            <h2>{current?.title??'라운드를 시작하세요'}</h2>
            <p>{current?current.players.length+'명 · '+current.holes.length+'홀':'함께할 선수와 코스를 정하고 우리 모임의 룰을 골라보세요.'}</p>
            {current&&<div className="hole-summary"><div><strong>{String(unfinished<0?current.holes.length:resumeHole).padStart(2,'0')}</strong> / {current.holes.length}홀</div>
              <div className="hole-strip" aria-hidden="true">{current.scores.map((row,i)=><i key={i} className={row.every(n=>n!==null)?'done':i===unfinished?'next':''}/>)}</div>
              <span>{complete}개 홀 입력 완료</span></div>}
          </article>
          <Btn primary onClick={current?resume:start}>{current?(needsRangeRecovery?'환산 범위 확인':reviewReady?'결과 검토·확정':resumeHole+'번 홀 이어서 입력'):'새 라운드'}</Btn>
        </section><section className="home-quick" aria-label="빠른 시작"><h2>빠른 시작</h2>
          {current&&<button onClick={start} aria-label="새 라운드">새 라운드<small>환경 · 선수 · 프리셋</small></button>}
          <button onClick={photo} aria-label="사진 교정 시작">사진 교정<small>{photoHint}</small></button>
          <button onClick={result} aria-label="결과 장부" className="home-ledger">결과 장부<small>선수별 포인트와 계산 근거</small></button>
          <button onClick={presets} aria-label="나만의 프리셋" className={current?'home-presets':''}>나만의 프리셋<small>저장한 모임 룰</small></button>
        </section></div>
        {latest?<section className="home-recent"><h2>최근 기록</h2><button onClick={()=>openRound(latest)}><span><b>{latest.title}</b><small>{latest.date} · {latest.holes.length}홀 · {latest.players.length}명 · {roundStatus(latest)}{latest.previous?' · 정정판':''}</small></span><strong>보기</strong></button></section>:<p className="home-recent-empty">{current?'다른 라운드 기록이 없습니다.':'완료한 라운드는 기록에서 다시 볼 수 있습니다.'}</p>}<p className="storage-note">현재 브라우저·이 주소에 저장됩니다. 기기 이동 전 라운드 기록에서 백업하세요.</p><button className="home-help" onClick={help}>설치·도움말</button></>}
      {notice&&<output aria-live="polite">{notice}</output>}
    </div><nav aria-label="주요 메뉴"><a href="#/home" aria-current="page"><i className="icon-home"/>라운드</a>
      <button onClick={presets}><i className="icon-presets"/>프리셋</button><button onClick={history}><i className="icon-history"/>라운드 기록</button></nav></main>
  </div>
}
