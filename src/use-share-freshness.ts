import {useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {sameJson,type Saved} from './records'
import {read} from './storage'
import {needsShareReview,resultSignal,shareVersion,type ShareVersion} from './share-freshness'
import {ResultSource} from './use-library'

const initialChoice=(version:ShareVersion)=>needsShareReview(version)?undefined:{version,id:version.round.id}

export function useShareFreshness(round:Saved,open:boolean,reset:()=>void){
  const source=useContext(ResultSource)!
  const current=useMemo(()=>shareVersion(source.db,round.id)!,[source.db,round.id])
  const previous=useRef(current)
  const [choice,setChoice]=useState(()=>initialChoice(current))
  const reviewed=choice?.version
  const forked=current.branches.length>0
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
    if(forked||source.local||before.round.id!==round.id)setChoice(initialChoice(current))
  },[current,source.local,round.id,invalidate,forked])
  useLayoutEffect(()=>{if(!open&&forked)setChoice(undefined)},[open,forked])
  useLayoutEffect(()=>()=>{generation.current++},[])

  const verify=useCallback(async (request:number)=>{
    try{
      const db=await read()
      if(request!==generation.current)return false
      if(!sameJson(current,shareVersion(db,round.id))){
        invalidate()
        if(forked)setChoice(undefined)
        setUnavailable(!source.refresh(db))
        return false
      }
      setUnavailable(false)
      return true
    }catch{
      if(request===generation.current){
        invalidate()
        if(forked)setChoice(undefined)
        setUnavailable(true)
      }
      return false
    }
  },[current,round.id,source,invalidate,forked])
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

  async function confirm(id:string){
    if(id!==round.id&&!current.branches.some(r=>r.id===id))return
    invalidate()
    if(await verify(generation.current))setChoice({version:current,id})
  }
  function reselect(){invalidate();setChoice(undefined)}
  const before=review&&!needsShareReview(current)&&reviewed&&!needsShareReview(reviewed)?reviewed.round:undefined
  return {generation,invalidate,verify,review,unavailable,confirm,newest:forked?undefined:current.newer[0],before,
    branches:current.branches,original:current.original,selected:review?undefined:choice?.id,reselect}
}
