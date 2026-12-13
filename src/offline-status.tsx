import {useEffect,useRef,useState} from 'react'
import {Btn} from './fields'

type State='checking'|'unsupported'|'uncontrolled'|'updating'|'changed'|'unverified'|'damaged'|'repairing'|'ready'
const messages:Record<State,string>={
  checking:'오프라인 실행 파일을 확인하고 있습니다.',
  unsupported:'이 브라우저에서는 오프라인 실행을 지원하지 않습니다.',
  uncontrolled:'이 탭은 아직 오프라인으로 실행할 수 없습니다. 연결 후 다시 확인하세요.',
  updating:'실행 파일을 업데이트하고 있습니다. 완료 후 다시 확인하세요.',
  changed:'다른 버전이 설치되었습니다. 입력을 저장한 뒤 새로고침하세요.',
  unverified:'오프라인 실행 파일을 확인하지 못했습니다. 연결 후 입력을 저장하고 새로고침하세요.',
  damaged:'실행 파일이 없거나 손상되었습니다. 연결 후 실행 파일을 복구하세요. 기록과 백업은 그대로 유지됩니다.',
  repairing:'실행 파일을 복구하고 있습니다.',
  ready:'이 탭에서 오프라인 실행 파일을 모두 확인했습니다.'
}

// Registration alone does not establish control, and a controller may outlive
// its cache. Ask this tab’s controller to verify the files it will serve.
function inspect(worker:ServiceWorker,repair:boolean):Promise<State>{
  return new Promise(resolve=>{
    const channel=new MessageChannel()
    const done=(state:State)=>{clearTimeout(timer);channel.port1.close();resolve(state)}
    const timer=setTimeout(()=>done('unverified'),repair?30000:8000)
    channel.port1.onmessage=({data})=>{
      const entry=document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
      if(!entry||typeof data?.entry!=='string')done('unverified')
      else if(entry!==data.entry)done('changed')
      else done(data.ready===true?'ready':'damaged')
    }
    try{worker.postMessage({type:repair?'notch-offline-repair':'notch-offline-check'},[channel.port2])}
    catch{done('unverified')}
  })
}

export function OfflineStatus(){
  const [online,setOnline]=useState(navigator.onLine)
  const [state,setState]=useState<State>('checking')
  const run=useRef<(repair?:boolean)=>void>(()=>{})
  useEffect(()=>{
    let sequence=0,registration:ServiceWorkerRegistration|undefined,installing:ServiceWorker|null=null
    const container=navigator.serviceWorker
    const refresh=()=>run.current()
    run.current=async(repair=false)=>{
      setOnline(navigator.onLine)
      if(!container){setState('unsupported');return}
      const check=++sequence
      setState(repair?'repairing':'checking')
      try{
        const reg=await container.getRegistration()
        if(check!==sequence)return
        if(reg!==registration){
          registration?.removeEventListener('updatefound',refresh)
          registration=reg
          registration?.addEventListener('updatefound',refresh)
        }
        const active=container.controller
        const pending=reg?.installing??reg?.waiting??(active?.state==='activating'?active:null)
        if(pending!==installing){
          installing?.removeEventListener('statechange',refresh)
          installing=pending
          installing?.addEventListener('statechange',refresh)
        }
        if(pending){setState('updating');return}
        if(!active||active!==reg?.active||active.state!=='activated'){setState('uncontrolled');return}
        const status=await inspect(active,repair)
        if(check===sequence)setState(active===container.controller&&active===reg.active?status:'uncontrolled')
      }catch{if(check===sequence)setState('unverified')}
    }
    refresh()
    container?.addEventListener('controllerchange',refresh)
    window.addEventListener('online',refresh)
    window.addEventListener('offline',refresh)
    window.addEventListener('pageshow',refresh)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      sequence++
      run.current=()=>{}
      registration?.removeEventListener('updatefound',refresh)
      installing?.removeEventListener('statechange',refresh)
      container?.removeEventListener('controllerchange',refresh)
      window.removeEventListener('online',refresh)
      window.removeEventListener('offline',refresh)
      window.removeEventListener('pageshow',refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[])
  return <>
    <p>브라우저 연결 표시: {online?'온라인':'오프라인'}</p>
    <p role="status">{messages[state]}</p>
    {state!=='unsupported'&&<Btn disabled={state==='checking'||state==='repairing'} onClick={()=>run.current()}>오프라인 파일 다시 확인</Btn>}
    {state==='damaged'&&<Btn onClick={()=>run.current(true)}>실행 파일 복구</Btn>}
  </>
}
