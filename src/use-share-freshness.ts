import {useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {sameJson,type Saved} from './records'
import {read} from './storage'
import {resultSignal,shareVersion,type ShareVersion} from './share-freshness'
import {ResultSource} from './use-library'

export function useShareFreshness(round:Saved,open:boolean,reset:()=>void){
  const source=useContext(ResultSource)!
  const current=useMemo(()=>shareVersion(source.db,round.id)!,[source.db,round.id])
  const previous=useRef(current)
  const [reviewed,setReviewed]=useState<ShareVersion|undefined>(()=>current.newer.length?undefined:current)
  const [unavailable,setUnavailable]=useState(false)
  const review=!sameJson(reviewed,current)
  const generation=useRef(0)
  const invalidate=useCallback(()=>{generation.current++;reset()},[reset])

  useLayoutEffect(()=>{
    const before=previous.current
    previous.current=current
    if(sameJson(before,current))return
    invalidate()
    // A locally requested change (e.g. finalizing a round) is already explicit.
    // An older record with later corrections always needs explicit confirmation.
    if(source.local||before.round.id!==round.id)setReviewed(current.newer.length?undefined:current)
  },[current,source.local,round.id,invalidate])
  useLayoutEffect(()=>()=>{generation.current++},[])

  const verify=useCallback(async (request:number)=>{
    try{
      const db=await read()
      if(request!==generation.current)return false
      if(!sameJson(current,shareVersion(db,round.id))){
        invalidate()
        setUnavailable(!source.refresh(db))
        return false
      }
      setUnavailable(false)
      return true
    }catch{
      if(request===generation.current){
        invalidate()
        setUnavailable(true)
      }
      return false
    }
  },[current,round.id,source,invalidate])
  useEffect(()=>{
    const check=()=>{void verify(generation.current)}
    const changed=(event:StorageEvent)=>{if(event.key===resultSignal||event.key===null)check()}
    window.addEventListener('storage',changed)
    window.addEventListener('pageshow',check)
    window.addEventListener('focus',check)
    check()
    return ()=>{
      window.removeEventListener('storage',changed)
      window.removeEventListener('pageshow',check)
      window.removeEventListener('focus',check)
    }
  },[verify,open])

  async function confirm(){
    if(await verify(generation.current))setReviewed(current)
  }
  const before=review&&!current.newer.length&&!reviewed?.newer.length?reviewed?.round:undefined
  return {generation,invalidate,verify,review,unavailable,confirm,newest:current.newer[0],before}
}
