import {useEffect,useRef,useState} from 'react'
import type {Grid,Cell} from './vision'
import type {Saved} from './records'
import {allowance} from './engine'
import {Select,Btn,Field,Num} from './fields'
type Page={file:File,hash:string,grid:Grid,cells?:Cell[],notes?:string[],originalUrl:string,url:string,width:number,height:number}
type Applied={hole:number,seat:number,value:number,source:string,par?:number}
export function Photo({round,onApply}:{round:Saved,onApply:(cells:Applied[])=>Promise<void>}){
  const [pages,setPages]=useState<Page[]>([]),[values,choose]=useState<Record<string,string>>({}),[message,say]=useState(''),[working,busy]=useState(false)
  const [source,setSource]=useState(0)
  const sourcePreview=useRef<HTMLElement>(null)
  const urls=useRef<string[]>([]),worker=useRef<Worker|null>(null),mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;urls.current.forEach(u=>URL.revokeObjectURL(u));worker.current?.terminate()}},[])
  const url=(b:Blob)=>{const u=URL.createObjectURL(b);urls.current.push(u);return u}
  const release=(u:string)=>{URL.revokeObjectURL(u);urls.current=urls.current.filter(value=>value!==u)}
  function showSource(index:number){
    setSource(index)
    requestAnimationFrame(()=>{sourcePreview.current?.focus({preventScroll:true});sourcePreview.current?.scrollIntoView({block:'start'})})
  }
  function removeSource(index:number){
    if(working)return
    const removed=pages[index];if(!removed)return
    const next=pages.filter((_,i)=>i!==index)
    new Set([removed.originalUrl,removed.url]).forEach(release)
    setPages(next);setSource(current=>Math.max(0,current>index?current-1:Math.min(current,next.length-1)))
    // Removing a source changes conflict and par evidence. Preserve the other
    // candidates, but require explicit selection and approval again.
    choose({});setUsePars(false);say(next.length?'사진을 제거했습니다. 남은 점수 후보를 다시 확인하세요.':'사진을 제거했습니다. 다시 선택할 수 있습니다.')
  }
  async function files(list:File[]){busy(true);try{const next=pages.slice();let duplicates=0
    for(const file of list){
      if(file.size>16*1024*1024||next.length>=12)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
      if(next.some(p=>p.hash===hash)){duplicates++;continue}
      const grid:Grid={layout:round.environment==='screen'?'auto':'grid',seat:0,notation:'gross',polarity:'light',pars:round.holes.map(h=>h.par),allowances:round.holes.map(h=>round.players.map(p=>allowance(p.handicap,h.si,round.holes.length))),rows:round.players.length,cols:9,firstRow:0,firstCol:0,firstHole:0,order:round.players.map((_,i)=>i),crop:[0,0,100,100],rotate:0,auto:true,header:true}
      const originalUrl=url(file)
      next.push({file,hash,grid,originalUrl,url:originalUrl,width:0,height:0})
    }setPages(next);setUsePars(false);say(duplicates?'중복 사진 '+duplicates+'장 제외':'사진마다 첫 홀과 표 범위를 확인하세요.')
  }catch(e){say((e as Error).message)}finally{busy(false)}}
  function edit(i:number,fn:(g:Grid)=>void){setPages(rows=>rows.map((p,k)=>{if(i!==k)return p;const grid=structuredClone(p.grid);fn(grid);return {...p,grid,cells:undefined}}));choose({});setUsePars(false)}
  async function scan(){busy(true);choose({});setUsePars(false);say('이 기기에서 숫자를 읽고 있습니다.')
    try{const next=[];for(const p of pages){const w=new Worker(new URL('./ocr.worker.ts',import.meta.url),{type:'module'});worker.current=w
      try{const result=await new Promise<{cells:Cell[],preview:Blob,notes:string[],width:number,height:number}>((res,rej)=>{w.onmessage=e=>e.data.error?rej(Error(e.data.error)):res(e.data);w.onerror=e=>rej(Error(e.message||'이 브라우저에서 사진 판독을 실행할 수 없습니다.'));w.postMessage({file:p.file,grid:p.grid,holes:round.holes.length})})
      if(!mounted.current)return;next.push({...p,cells:result.cells,notes:result.notes,url:url(result.preview),width:result.width,height:result.height})
      }finally{w.terminate();worker.current=null}}
      pages.forEach(p=>{if(p.url!==p.originalUrl)release(p.url)})
      setPages(next);say('후보를 원본과 대조하세요. 체크한 셀만 적용합니다.')
    }catch(e){say((e as Error).message)}finally{busy(false)}}
  const groups=new Map<string,{p:Page,c:Cell}[]>()
  for(const p of pages)for(const c of p.cells??[]){const key=c.hole+'-'+c.seat;groups.set(key,[...(groups.get(key)??[]),{p,c}])}
  const [usePars,setUsePars]=useState(false)
  const parChoices=new Map<number,Set<number>>()
  for(const [key,items] of groups)if(values[key])for(const {c} of items)if(c.par!==undefined){const options=parChoices.get(c.hole)??new Set();options.add(c.par);parChoices.set(c.hole,options)}
  const ambiguous=[...parChoices.values()].some(v=>v.size!==1)
  const differs=[...parChoices].filter(([h,v])=>v.size!==1||!v.has(round.holes[h].par)).length
  const allReady=pages.length>0&&pages.every(p=>p.cells)
  const accepted=Object.entries(values).filter(([,v])=>/^[1-9]\d?$/.test(v))
  const preview=pages[source]
  return <div className="photo-grid"><section className="photo-source" aria-label="원본 카드"><h2>원본 카드</h2><Field label="스코어카드 사진 여러 장"><input className="file" type="file" accept="image/*" multiple disabled={working} onChange={e=>{files(Array.from(e.target.files??[]));e.target.value=''}}/></Field>
  {preview&&<figure className="source-preview" ref={sourcePreview} tabIndex={-1} aria-label="대조할 사진 원본">{pages.length>1&&<Field label="대조할 사진"><select value={source} onChange={e=>setSource(+e.target.value)}>{pages.map((p,i)=><option value={i} key={p.hash}>{p.file.name}</option>)}</select></Field>}<img src={preview.originalUrl} alt={preview.file.name+' 카드 전체'}/><figcaption>{preview.file.name}</figcaption><Btn disabled={working} onClick={()=>removeSource(source)}>선택한 사진 제거</Btn></figure>}
  {pages.map((p,i)=><details key={p.hash}><summary>{i+1} · {p.file.name}</summary><fieldset disabled={working}><legend>표 매핑</legend><Select label="카드 양식" value={p.grid.layout??'grid'} options={{auto:'자동 감지',grid:'일반 표',personal:'개인 스크린 카드 · 전후반 2단'}} onChange={v=>edit(i,g=>{g.layout=v})}/>{p.grid.layout!=='grid'&&<Field label="개인 카드 선수"><select value={p.grid.seat??0} onChange={e=>edit(i,g=>{g.seat=+e.target.value})}>{round.players.map((p,j)=><option key={p.id} value={j}>{p.name}</option>)}</select></Field>}<Select label="원본 점수 표기" value={p.grid.notation??'gross'} options={{gross:'총타',net:'네트',relative:'파 대비 E / +1 / −1'}} onChange={v=>edit(i,g=>{g.notation=v})}/><Select label="사진 배경" value={p.grid.polarity??'light'} options={{light:'밝은 배경',dark:'어두운 배경'}} onChange={v=>edit(i,g=>{g.polarity=v})}/>
    <p>선수 점수 영역을 지정하세요. 이름·합계 열과 파·핸디 행은 범위에서 제외하세요.</p>
    <Num label="첫 홀 번호" min={1} max={round.holes.length} value={p.grid.firstHole+1} onChange={n=>edit(i,g=>{g.firstHole=n-1})}/>
    <div className="pair"><Num label="표 열 수" min={1} max={24} value={p.grid.cols} onChange={n=>edit(i,g=>{g.cols=n})}/><Num label="표 행 수" min={1} max={12} value={p.grid.rows} onChange={n=>edit(i,g=>{g.rows=n})}/>
    <Num label="첫 점수 열 (1부터)" min={1} max={24} value={p.grid.firstCol+1} onChange={n=>edit(i,g=>{g.firstCol=n-1})}/><Num label="첫 선수 행 (1부터)" min={1} max={12} value={p.grid.firstRow+1} onChange={n=>edit(i,g=>{g.firstRow=n-1})}/></div>
    {p.grid.order.map((v,k)=><Field key={k} label={'선수 행 '+(k+1)}><select value={v} onChange={e=>edit(i,g=>{const other=g.order.indexOf(+e.target.value);g.order[other]=g.order[k];g.order[k]=+e.target.value})}>{round.players.map((s,j)=><option key={s.id} value={j}>{s.name}</option>)}</select></Field>)}
    <div className="pair">{p.grid.crop.map((v,k)=><Num key={k} label={['왼쪽 %','위 %','오른쪽 %','아래 %'][k]} value={v} max={100} onChange={n=>edit(i,g=>{g.crop[k]=n})}/>)}</div>
    <Btn onClick={()=>edit(i,g=>{g.rotate=(g.rotate+1)%4})}>오른쪽 회전 · {p.grid.rotate*90}°</Btn><label><input type="checkbox" checked={p.grid.auto} onChange={e=>edit(i,g=>{g.auto=e.target.checked})}/> 표 선 자동 감지</label><label><input type="checkbox" checked={!!p.grid.header} onChange={e=>edit(i,g=>{g.header=e.target.checked})}/> 인쇄된 홀 번호로 전·후반 찾기</label><label><input type="checkbox" checked={!!p.grid.total} onChange={e=>edit(i,g=>{g.total=e.target.checked})}/> 마지막 열은 합계 · 타수와 대조</label></fieldset></details>)}
    <Btn primary disabled={!pages.length||working} onClick={scan}>{working?'처리 중…':'점수 후보 읽기'}</Btn><p role="status">{message}</p>
    </section><section className="photo-review" aria-label="교정할 점수"><h2>점수 교정</h2>{!allReady&&<p>사진을 선택하고 점수 후보를 읽으면 원본과 대조할 수 있습니다.</p>}
    {allReady&&pages.flatMap(p=>(p.notes??[]).map((n,i)=><p key={p.hash+i}>{p.file.name} · {n}</p>))}
    {allReady&&[...groups.entries()].map(([key,items])=>{const {c}=items[0],manual=round.scores[c.hole][c.seat],opts=[...new Set(items.map(it=>it.c.value).filter(n=>n!==null))],conflict=new Set([...opts,...(manual===null?[]:[manual])]).size>1
      return <section className="card" key={key}><h3>{c.hole+1}번 홀 · {round.players[c.seat].name}{conflict?' · 충돌':''}</h3><p>기존 기록 {manual??'미입력'}</p>
      {items.map(({p,c})=>{const [x,y,w,h]=c.bbox;return <div className="ocr-option" key={p.hash}><button aria-label={p.file.name+' 카드 전체 보기'} onClick={()=>showSource(pages.indexOf(p))}><svg width="70" height="42" viewBox={[x,y,w,h].join(' ')} role="img" aria-label={p.file.name+' 원본 셀'}><image href={p.url} width={p.width} height={p.height}/></svg></button><span>{p.file.name} · 원문 {c.raw??'—'}{c.par?' · PAR '+c.par:''} · 총타 {c.value??'판독 보류'}{c.confidence<.82?' · 확인 필요':''}</span></div>})}
      <div className="actions">{opts.map(n=><Btn key={n} onClick={()=>choose({...values,[key]:String(n)})}>{n}타 선택</Btn>)}</div><Field label="적용할 타수 (빈칸은 건너뜀)"><input type="number" min={1} max={99} value={values[key]??''} onChange={e=>choose({...values,[key]:e.target.value})}/></Field></section>})}
    {allReady&&differs>0&&<label><input type="checkbox" disabled={ambiguous} checked={usePars} onChange={e=>setUsePars(e.target.checked)}/>{ambiguous?'원본 간 파 충돌 · 해당 셀 선택을 해제하고 원본을 확인하세요.':differs+'개 홀의 파를 원본으로 변경하고 재계산'}</label>}
    {allReady&&<Btn primary disabled={!!differs&&(!usePars||ambiguous)||!accepted.length||working||accepted.length!==Object.values(values).filter(Boolean).length} onClick={()=>onApply(accepted.map(([k,v])=>{const [hole,seat]=k.split('-').map(Number);return {hole,seat,value:+v,par:usePars?parChoices.get(hole)?.values().next().value:undefined,source:'ocr:'+groups.get(k)!.map(it=>it.p.hash).join(',')}}))}>{accepted.length}셀 확인 · 스코어카드에 적용</Btn>}
    <Btn onClick={()=>{location.hash='/live/'+round.id}}>취소 · 스코어카드로</Btn></section></div>
}
