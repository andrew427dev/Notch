import {cloneElement,useId,type ReactElement,type ReactNode} from 'react'
export const games={stroke:'스트로크',skins:'스킨스',match:'매치플레이',nassau:'나소',stableford:'스테이블포드'}
export function Field({label,children}:{label:string,children:ReactElement<{id?:string}>}){
  const id=useId()
  return <div className="field"><label htmlFor={id}>{label}</label>{cloneElement(children,{id})}</div>
}
export function Num({label,value,onChange,min=0,max=1000000}:{label:string,value:number,onChange:(n:number)=>void,min?:number,max?:number}){return <Field label={label}><input type="number" min={min} max={max} step="1" value={Number.isNaN(value)?'':value} onChange={e=>onChange(e.target.valueAsNumber)}/></Field>}
export function Select<T extends string>({label,value,options,onChange}:{label:string,value:T,options:Record<T,string>,onChange:(s:T)=>void}){return <Field label={label}><select value={value} onChange={e=>onChange(e.target.value as T)}>{Object.entries<string>(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>}
export function Hero({label,title,detail}:{label:string,title:string,detail:string}){return <article className="hero"><small>{label}</small><h2>{title}</h2><p>{detail}</p></article>}
export function Row({label,value}:{label:string,value:ReactNode}){return <div className="row"><span>{label}</span><strong>{value}</strong></div>}
export function Btn({children,onClick,primary,disabled=false}:{children:ReactNode,onClick:()=>void,primary?:boolean,disabled?:boolean}){return <button type="button" className={primary?'primary':''} onClick={onClick} disabled={disabled}>{children}</button>}
