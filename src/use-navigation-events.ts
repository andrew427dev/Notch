import {useEffect,type RefObject} from 'react'

export type Screen='home'|'setup'|'builder'|'presets'|'live'|'result'|'history'|'backup'|'photo'|'stats'|'help'
type Position={y:number,focus?:string}
type NavigationEvents={
  routeRef:RefObject<string>
  approvedHash:RefObject<string|undefined>
  trail:RefObject<(Position&{route:string})[]>
  returnPosition:RefObject<Position|undefined>
  guardRef:RefObject<()=>Promise<boolean>>
  navRef:RefObject<(screen:Screen,id?:string)=>void>
  photoDirty:RefObject<boolean>
  courseDirty:RefObject<boolean>
  ruleSaveLock:RefObject<boolean>
  draftStorageFailed:RefObject<{setup:boolean,rule:boolean}>
  advanceLock:RefObject<boolean>
  onRouteChange:()=>void
  setRoute:(route:string)=>void
  error:(message:string)=>void
  notice:(message:string)=>void
}

// These are App's existing mutable refs, not snapshots of their current values.
// Navigation policy and score-transition timing remain beside App's DOM locks.
export function useNavigationEvents({routeRef,approvedHash,trail,returnPosition,guardRef,navRef,photoDirty,courseDirty,ruleSaveLock,draftStorageFailed,advanceLock,onRouteChange,setRoute,error,notice}:NavigationEvents){
  useEffect(()=>{
    // Hashchange runs after the browser moves. Identify entries from this
    // document so cancelling Back or Forward can return to the original
    // entry without overwriting the destination or discarding forward history.
    const session=performance.timeOrigin
    let index=0
    const mark=(hash:string)=>history.replaceState({...history.state,notchRoute:{session,index,hash}},'')
    mark(routeRef.current)
    const hash=async()=>{const next=location.hash,old=routeRef.current
      if(next===old)return
      const point=history.state?.notchRoute
      const visited=point?.session===session&&point.hash===next&&Number.isInteger(point.index)
      if(approvedHash.current===next)approvedHash.current=undefined
      else if(!await guardRef.current()){
        if(visited&&point.index!==index)history.go(index-point.index)
        else history.replaceState(history.state,'',old||location.pathname+location.search)
        return
      }
      else if(visited&&point.index<index){
        const [entry]=trail.current.splice(Math.max(0,trail.current.length-(index-point.index)))
        if(entry?.route===next)returnPosition.current={y:entry.y,focus:entry.focus}
      }
      else trail.current.push({route:old,y:0})
      if(visited)index=point.index
      else {index++;mark(next)}
      onRouteChange()
      routeRef.current=next;setRoute(next);error('');notice('')
    }
    const links=(event:MouseEvent)=>{const a=(event.target as Element).closest?.('a[href^="#/"]');if(!a||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();const [s,id]=a.getAttribute('href')!.slice(2).split('/');navRef.current(s as Screen,id)}
    const unload=(event:BeforeUnloadEvent)=>{if(photoDirty.current||courseDirty.current||ruleSaveLock.current||Object.values(draftStorageFailed.current).some(Boolean)||advanceLock.current||document.querySelector('[data-score-input][data-dirty],[data-rule-draft][data-dirty], dialog.qr-rates[open][data-dirty="true"]')){event.preventDefault();event.returnValue=''}}
    addEventListener('hashchange',hash);document.addEventListener('click',links);addEventListener('beforeunload',unload)
    if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notice('오프라인 사용을 준비하지 못했습니다. 설치·도움말에서 연결 상태를 확인하세요.'))
    return()=>{removeEventListener('hashchange',hash);document.removeEventListener('click',links);removeEventListener('beforeunload',unload)}
  },[])
}
