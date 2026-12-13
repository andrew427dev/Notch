import {createContext,useEffect,useMemo,useRef,useState} from 'react'
import {empty,type Library} from './records'
import {read,write,type Checkpoint} from './storage'
import {validateRoundChanges} from './round-write'
import {friendlyError} from './ux'
import {announceResultChange} from './share-freshness'

export const ResultSource=createContext<{
  db:Library
  local:boolean
  refresh:(current:Library)=>boolean
}|null>(null)

// Keep the mutable queue ref intact: score transitions drain and compare its
// exact current promise, and explicitly clear only the rejected operation.
export function useLibrary({error,notice}:{error:(message:string)=>void,notice:(message:string)=>void}){
  const [db,setDb]=useState<Library>(empty),dbRef=useRef(db),busy=useRef(false),queue=useRef<Promise<unknown>>(Promise.resolve())
  const [ready,setReady]=useState(false),[loadError,setLoadError]=useState('')
  const [local,setLocal]=useState(false)
  function syncDb(d:Library,writtenHere=false){dbRef.current=d;setDb(d);setLocal(writtenHere)}
  // A read started by a previous render must not replace a later local write.
  function refreshIfCurrent(previous:Library,current:Library){
    if(busy.current||dbRef.current!==previous)return false
    syncDb(current)
    return true
  }
  const resultSource=useMemo(()=>({
    db,local,refresh:(current:Library)=>refreshIfCurrent(db,current)
  }),[db,local])
  async function load(){setLoadError('');try{syncDb(await read());setReady(true);error('')}catch(e){const message=friendlyError(e);setLoadError(message);error(message)}}
  useEffect(()=>{
    void load()
    const refresh=()=>{
      if(document.hidden||busy.current)return
      const previous=dbRef.current
      read().then(current=>refreshIfCurrent(previous,current)).catch(e=>error(friendlyError(e)))
    }
    document.addEventListener('visibilitychange',refresh)
    return()=>document.removeEventListener('visibilitychange',refresh)
  },[])
  async function commit(
    mutate: (library: Library) => unknown,
    message = '저장했습니다.',
    checkpoint: Checkpoint = false,
    prerequisite?: Promise<boolean>,
    onFailure?: (reason: string) => void
  ) {
    if (!ready) return false
    const op = queue.current.then(async () => {
      if (prerequisite && !await prerequisite) return false
      busy.current = true
      error('')
      try {
        const expected = typeof checkpoint === 'object' ? checkpoint.current.revision : dbRef.current.revision
        const saved = await write(expected, library => validateRoundChanges(library, mutate, !!checkpoint), checkpoint)
        syncDb(saved,true)
        announceResultChange()
        notice(message)
        return true
      } catch (cause) {
        const reason=friendlyError(cause)
        onFailure?.(reason)
        error(reason)
        try { syncDb(await read()) } catch { /* The last loaded library remains available. */ }
        return false
      } finally {
        busy.current = false
      }
    })
    queue.current = op
    return op
  }
  // Direct exports must read the durable store at the time of the action.
  return {db,ready,loadError,load,commit,queue,readCurrent:read,resultSource}
}
