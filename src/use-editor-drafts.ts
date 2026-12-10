import {useEffect,useRef,useState,type RefObject} from 'react'
import {defaults} from './engine'
import type {Saved} from './records'
import type {PresetBase} from './edit-conflicts'
import {loadDraft,saveDraft,validSetup,validRule,type SetupDraft,type RuleDraft} from './drafts'

// Initial reads remain in setup-then-rule order. Persistence is called separately
// after navigation listeners so App keeps its original mounted-effect order.
export function useEditorDrafts(createRound:()=>Saved,createReserve:()=>Saved['holes']){
  const [cachedSetup]=useState(()=>loadDraft<SetupDraft>('setup-draft',validSetup)),[cachedRule]=useState(()=>loadDraft<RuleDraft>('rule-draft',validRule))
  const [newRound,setDraft]=useState(()=>cachedSetup?.round??createRound()),[setupActive,setSetupActive]=useState(!!cachedSetup)
  const [reserve,setReserve]=useState(()=>cachedSetup?.reserve??createReserve()),[draftNext,setDraftNext]=useState(cachedSetup?.next??'live'),[courseNotice,setCourseNotice]=useState('')
  const [rules,setRules]=useState(()=>cachedRule?.rules??defaults()),[presetId,setPresetId]=useState(cachedRule?.presetId??''),[name,setName]=useState(cachedRule?.name??'')
  const [editBase,setEditBase]=useState<PresetBase | undefined>(cachedRule?.presetBase)
  const ruleSaveLock=useRef(false),[savingRule,setSavingRule]=useState(false)
  const [fromSetup,from]=useState(cachedRule?.fromSetup??false),[ruleReturn,setRuleReturn]=useState(cachedRule?.returnTo??''),[ruleActive,setRuleActive]=useState(!!cachedRule)
  return {newRound,setDraft,setupActive,setSetupActive,reserve,setReserve,draftNext,setDraftNext,courseNotice,setCourseNotice,rules,setRules,presetId,setPresetId,name,setName,editBase,setEditBase,ruleSaveLock,savingRule,setSavingRule,fromSetup,from,ruleReturn,setRuleReturn,ruleActive,setRuleActive}
}

export function useEditorDraftStorage(drafts:ReturnType<typeof useEditorDrafts>,draftStorageFailed:RefObject<{setup:boolean,rule:boolean}>,notice:(message:string)=>void){
  const {newRound,reserve,setupActive,draftNext,rules,name,presetId,editBase,fromSetup,ruleReturn,ruleActive}=drafts
  useEffect(()=>{
    const ok=saveDraft('setup-draft',setupActive?{round:newRound,reserve,next:draftNext}:undefined)
    draftStorageFailed.current.setup=!ok;if(!ok)notice('이 탭의 초안을 보관하지 못했습니다. 설정을 완료하기 전 탭을 닫지 마세요.')
  },[newRound,reserve,setupActive,draftNext])
  useEffect(()=>{const ok=saveDraft('rule-draft',ruleActive?{rules,name,presetId,presetBase:editBase,fromSetup,returnTo:ruleReturn}:undefined);draftStorageFailed.current.rule=!ok;if(!ok){notice('룰 초안을 보관하지 못했습니다. 적용 또는 저장한 뒤 탭을 닫으세요.')}},[rules,name,presetId,editBase,fromSetup,ruleReturn,ruleActive])
}
