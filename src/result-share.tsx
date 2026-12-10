import {useEffect,useRef,useState} from 'react'
import type {Saved} from './records'
import {resultShareText,resultShareFilename,wrapShareLines,type RoundReport} from './result-share-data.ts'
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
  context.fillStyle='#f6f6fd';context.fillRect(0,0,canvas.width,canvas.height)
  context.font=font;context.textBaseline='top';context.fillStyle='#202334'
  for(let index=0;index<lines.length;index++)context.fillText(lines[index],padding,padding+index*lineHeight)
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('이미지 준비가 지연됐습니다. 다시 시도하거나 텍스트 복사를 사용하세요.')),15000)
    canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(Error('이미지를 만들지 못했습니다. 텍스트 복사를 사용하세요.'))},'image/png')
  })
}

export function ResultShare({round,report}:{round:Saved;report:RoundReport}){
  const [open,setOpen]=useState(false),[names,setNames]=useState(true),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [image,setImage]=useState<{url:string,blob:Blob}>()
  const preview=useRef<HTMLTextAreaElement>(null),generation=useRef(0)
  const text=resultShareText(round,report,names)
  useEffect(()=>{setMessage('');setError('');setImage(undefined);setBusy(false);generation.current++},[text])
  useEffect(()=>()=>{generation.current++},[])
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image.url)},[image])
  async function copy(){
    const request=generation.current
    setError('');setMessage('')
    try{
      if(!navigator.clipboard?.writeText)throw Error('복사를 지원하지 않습니다.')
      await navigator.clipboard.writeText(text);if(request===generation.current)setMessage('결과 텍스트를 복사했습니다.')
    }catch{if(request===generation.current){preview.current?.focus();preview.current?.select();setError('자동 복사를 완료하지 못했습니다. 미리보기의 선택된 텍스트를 직접 복사하세요.')}}
  }
  async function prepareImage(){
    if(busy)return
    const request=++generation.current
    setBusy(true);setError('');setMessage('')
    try{const blob=await resultImage(text);if(request===generation.current)setImage({blob,url:URL.createObjectURL(blob)})}
    catch(error){if(request===generation.current)setError((error as Error).message)}
    finally{if(request===generation.current)setBusy(false)}
  }
  function saveImage(){
    if(!image)return
    const anchor=document.createElement('a');anchor.href=image.url;anchor.download=resultShareFilename(round,'png');document.body.append(anchor);anchor.click();anchor.remove()
    setError('');setMessage('이미지 저장을 요청했습니다. 기기의 다운로드 위치를 확인하세요.')
  }
  async function share(){
    const request=generation.current
    setError('');setMessage('')
    try{
      if(!navigator.share)throw Error('이 브라우저에서는 기기 공유를 지원하지 않습니다.')
      await navigator.share({title:'Notch '+(round.final?'확정 결과':'잠정 결과'),text})
      if(request===generation.current)setMessage('기기 공유 창을 완료했습니다.')
    }catch(error){if(request===generation.current&&(error as Error).name!=='AbortError')setError('기기 공유를 완료하지 못했습니다. 텍스트 복사 또는 이미지 저장을 사용하세요.')}
  }
  return <details className="result-share" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>결과 공유</summary>
    {open&&<>
      <p>내용을 확인한 뒤 복사하거나 이미지로 저장하세요. 공개 링크를 만들지 않습니다.</p>
      <label className="share-name-toggle"><input type="checkbox" checked={names} disabled={busy} onChange={event=>setNames(event.target.checked)}/>참가자 이름 포함</label>
      <label className="share-preview-label">공유할 결과 미리보기<textarea aria-label="공유할 결과 미리보기" ref={preview} readOnly value={text} rows={Math.min(16,text.split('\n').length)}/></label>
      <div className="share-actions"><button type="button" onClick={copy}>텍스트 복사</button><button type="button" disabled={busy} onClick={prepareImage}>{busy?'이미지 만드는 중…':'이미지 미리보기'}</button>{typeof navigator.share==='function'&&<button type="button" onClick={share}>텍스트 기기 공유</button>}</div>
      {image&&<figure className="share-image"><img src={image.url} alt="위 미리보기와 같은 내용의 Notch 결과 이미지"/><figcaption>선수 이름·정산 방향·반영 홀을 확인하세요.</figcaption><button type="button" onClick={saveImage}>PNG 이미지 저장</button></figure>}
      {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
    </>}
  </details>
}
