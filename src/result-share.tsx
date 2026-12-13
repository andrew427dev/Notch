import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import type {Saved} from './records'
import {resultShareText,resultShareFilename,wrapShareLines,playerLabels,type RoundReport} from './result-share-data.ts'
import {gameSummary,activeRuleNotes} from './setup-summary.ts'
import {shareAmountChanges,shareBalances,shareDifferences} from './share-freshness'
import {storedRoundReport} from './range-recovery'
import {useShareFreshness} from './use-share-freshness'
import './result-share.css'

export async function resultImage(text:string):Promise<Blob>{
  await document.fonts?.ready
  const width=1000,padding=56,lineHeight=38,canvas=document.createElement('canvas')
  const context=canvas.getContext('2d')
  if(!context)throw Error('이 브라우저에서 이미지를 만들 수 없습니다. 텍스트 복사를 사용하세요.')
  const font='26px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  context.font=font
  const lines=wrapShareLines(text,width-padding*2,value=>context.measureText(value).width)
  canvas.width=width;canvas.height=padding*2+lines.length*lineHeight
  context.fillStyle='#f4f7f3';context.fillRect(0,0,canvas.width,canvas.height)
  context.fillStyle='#124b38';context.fillRect(0,0,width,padding+lineHeight-12)
  context.font=font;context.textBaseline='top'
  lines.forEach((line,index)=>{
    context.fillStyle=index===0?'#ffffff':line.includes(' → ')?'#124b38':'#142922'
    context.fillText(line,padding,index===0?26:padding+index*lineHeight)
  })
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('이미지 준비가 지연됐습니다. 다시 시도하거나 텍스트 복사를 사용하세요.')),15000)
    canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(Error('이미지를 만들지 못했습니다. 텍스트 복사를 사용하세요.'))},'image/png')
  })
}

export function ResultShare({round,report}:{round:Saved;report:RoundReport}){
  const [open,setOpen]=useState(false),[names,setNames]=useState(true),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [includeTitle,setTitle]=useState(true),[includeDate,setDate]=useState(true)
  const [image,setImage]=useState<{url:string,text:string}>()
  const preview=useRef<HTMLTextAreaElement>(null)
  const options={includeTitle,includeDate}
  const reset=useCallback(()=>{setMessage('');setError('');setImage(undefined);setBusy(false)},[])
  const {generation,invalidate,verify,review,unavailable,confirm,newest,before,branches,original,selected,reselect}=useShareFreshness(round,open,reset)
  const choices=useMemo(()=>{
    if(!open||!original)return []
    const cards=branches.map((candidate,i)=>({
      candidate,label:'정정본 '+(i+1),result:candidate.final??storedRoundReport(candidate),
      differences:shareDifferences(original,candidate)
    }))
    if(!branches.some(r=>r.id===round.id))cards.push({
      candidate:round,label:round.previous?'이전 정정본':'원본',result:report,differences:shareDifferences(original,round)
    })
    return cards
  },[open,branches,original,round,report])
  const chosen=choices.find(card=>card.candidate.id===selected)
  const sharedRound=chosen?.candidate??round
  const text=original&&!chosen?.result?'':resultShareText(sharedRound,chosen?.result??report,names,options)
  const changes=open&&!unavailable&&shareAmountChanges(before,round,report,names)
  const blocked=!text||review||unavailable||busy
  useLayoutEffect(()=>{invalidate()},[text,open,invalidate])
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image.url)},[image])
  async function copy(){
    const request=generation.current
    if(blocked||!await verify(request))return
    setError('');setMessage('')
    try{
      if(!navigator.clipboard?.writeText)throw Error('복사를 지원하지 않습니다.')
      await navigator.clipboard.writeText(text);if(request===generation.current)setMessage('결과 텍스트를 복사했습니다.')
    }catch{if(request===generation.current){preview.current?.focus();preview.current?.select();setError('자동 복사를 완료하지 못했습니다. 미리보기의 선택된 텍스트를 직접 복사하세요.')}}
  }
  async function prepareImage(){
    if(blocked)return
    const request=++generation.current
    setBusy(true);setError('');setMessage('')
    try{
      if(!await verify(request))return
      const blob=await resultImage(text)
      if(request===generation.current&&await verify(request))setImage({text,url:URL.createObjectURL(blob)})
    }
    catch(error){if(request===generation.current)setError((error as Error).message)}
    finally{if(request===generation.current)setBusy(false)}
  }
  async function saveImage(){
    if(blocked||!image||image.text!==text||!await verify(generation.current))return
    const anchor=document.createElement('a');anchor.href=image.url;anchor.download=resultShareFilename(sharedRound,'png',options);document.body.append(anchor);anchor.click();anchor.remove()
    setError('');setMessage('이미지 저장을 요청했습니다. 기기의 다운로드 위치를 확인하세요.')
  }
  async function share(){
    const request=generation.current
    setError('');setMessage('')
    // Keep the user gesture: only the durable read precedes native sharing.
    // If a slow device loses activation, never retry without another tap.
    const activated=navigator.userActivation?.isActive
    if(blocked||!await verify(request))return
    if(activated&&!navigator.userActivation.isActive){
      setError('기록을 확인하는 동안 공유 시간이 지났습니다. 기기 공유를 다시 누르거나 텍스트 복사 또는 이미지 저장을 사용하세요.')
      return
    }
    try{
      if(!navigator.share)throw Error('이 브라우저에서는 기기 공유를 지원하지 않습니다.')
      await navigator.share({title:'Notch '+(sharedRound.final?'확정 결과':'잠정 결과'),text})
      if(request===generation.current)setMessage('기기 공유 창을 완료했습니다.')
    }catch(error){if(request===generation.current&&(error as Error).name!=='AbortError')setError('기기 공유를 완료하지 못했습니다. 텍스트 복사 또는 이미지 저장을 사용하세요.')}
  }
  const notes=round.quick?[]:activeRuleNotes(round.rules,round.engine)
  return <>
  {!round.quick&&<details className="result-rules">
    <summary>적용한 게임과 정산 규칙</summary>
    <p>{round.rules.basis==='net'?'네트':'총타'} 기준 · {gameSummary(round.rules,playerLabels(round))}</p>
    {notes.length>0&&<ul className="rule-summary">{notes.map((note,i)=><li key={i}>{note}</li>)}</ul>}
  </details>}
  <details className="result-share" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>결과 공유</summary>
    {open&&<>
      <p>내용을 확인한 뒤 복사하거나 이미지로 저장하세요. 공개 링크를 만들지 않습니다.</p>
      <div className="share-options" role="group" aria-label="공유할 정보">
        <label className="share-name-toggle"><input type="checkbox" checked={names} disabled={busy} onChange={event=>setNames(event.target.checked)}/>참가자 이름 포함</label>
        <label className="share-name-toggle"><input type="checkbox" checked={includeTitle} disabled={busy} onChange={event=>setTitle(event.target.checked)}/>코스명 포함</label>
        <label className="share-name-toggle"><input type="checkbox" checked={includeDate} disabled={busy} onChange={event=>setDate(event.target.checked)}/>날짜 포함</label>
      </div>
      {includeTitle&&(!names||!includeDate)&&<small>코스명은 이미지 파일명에도 들어갑니다. 이름이나 날짜를 직접 썼다면 코스명도 숨겨 주세요.</small>}
      {unavailable?<div className="share-check">
        <p role="alert">저장된 결과를 확인하지 못해 공유를 중단했습니다. 기록을 다시 확인해 주세요.</p>
        <button type="button" onClick={()=>void verify(generation.current)}>기록 다시 확인</button>
      </div>:<>
        {original&&(chosen?<div className="share-check">
          <p role="status">공유할 기록 · {chosen.label} · {sharedRound.final?'확정':'잠정'}{sharedRound.id!==round.id?' · 현재 화면과 다른 기록':''}</p>
          <small>이번 공유에만 적용됩니다. 저장된 기록과 통계는 바뀌지 않습니다.</small>
          <button type="button" disabled={busy} onClick={reselect}>정정본 다시 선택</button>
        </div>:<section className="share-check share-branches" aria-label="정정본 비교">
          <p role="alert">정정 이력이 여러 갈래입니다. 보관 순서와 아래 번호로는 어떤 기록이 더 나중에 작성됐는지 알 수 없습니다. 결과를 비교하고 공유할 기록을 선택하세요.</p>
          {choices.map(({candidate,label,result,differences})=><article key={candidate.id}>
            <b>{label} · {candidate.final?'확정':'잠정'}{candidate.id===round.id?' · 현재 화면':''}</b>
            {result?<p>{shareBalances(candidate,result,names).join(' · ')}</p>:<p>공유하려면 먼저 환산 범위를 복구하세요.</p>}
            {candidate.id!==original.id&&<small>원본과 비교 · {differences.join(' / ')||'입력된 정산 항목이 같습니다.'}</small>}
            <button type="button" disabled={!result} onClick={()=>void confirm(candidate.id)}>{label} 공유용으로 선택</button>
          </article>)}
        </section>)}
        {text&&<label className="share-preview-label">공유할 결과 미리보기<textarea aria-label="공유할 결과 미리보기" ref={preview} readOnly value={text} rows={Math.min(16,text.split('\n').length)}/></label>}
        {review&&!original&&<div className="share-check">
          {newest?<><p role="alert">이 기록 이후에 정정 사본이 생겼습니다. 공유할 결과가 맞는지 확인하세요.</p>
            <a href={'#/result/'+newest.id}>최신 정정 사본 보기</a></>:
            <p role="alert">다른 화면에서 기록이 바뀌어 결과를 갱신했습니다. 공유 전 최신 내용을 확인하세요.</p>}
          {changes&&<section className="share-changes" aria-label="공유 전 변경 내역">
            <b>개인별 {round.quick?'순액':'순포인트'} · 이전 → 최신</b>
            <dl>{changes.map((row,i)=><div key={i}>
              <dt>{row.name}</dt><dd>{row.before} → <strong>{row.after}</strong></dd>
            </div>)}</dl>
          </section>}
          <button type="button" onClick={()=>void confirm(round.id)}>{newest?'이전 기록으로 공유 확인':'최신 결과 확인'}</button>
        </div>}
      </>}
      <div className="share-actions"><button type="button" disabled={blocked} onClick={copy}>텍스트 복사</button><button type="button" disabled={blocked} onClick={prepareImage}>{busy?'이미지 만드는 중…':'이미지 미리보기'}</button>{typeof navigator.share==='function'&&<button type="button" disabled={blocked} onClick={share}>텍스트 기기 공유</button>}</div>
      {image&&image.text===text&&<figure className="share-image"><img src={image.url} alt="위 미리보기와 같은 내용의 Notch 결과 이미지"/><figcaption>선수 이름·정산 방향·반영 홀을 확인하세요.</figcaption><button type="button" disabled={blocked} onClick={saveImage}>PNG 이미지 저장</button></figure>}
      {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
    </>}
  </details></>
}
