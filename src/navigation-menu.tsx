import {useEffect,useRef} from 'react'
export function RouteMenu({actions,context}:{actions:{key:string,label:string,run:()=>void}[],context?:string}){
 const ref=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{const close=(e:PointerEvent|KeyboardEvent)=>{const node=ref.current;if(!node?.open)return;if(e instanceof KeyboardEvent){if(e.key!=='Escape')return;e.preventDefault();node.open=false;node.querySelector('summary')?.focus()}else if(!node.contains(e.target as Node))node.open=false};document.addEventListener('pointerdown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)}},[])
 return <details ref={ref} className="route-menu"><summary>메뉴</summary><div>{typeof context==='string'&&context&&<p className="menu-context">현재 대상 · {context}</p>}{actions.map(a=><button key={a.key} onClick={()=>{if(ref.current)ref.current.open=false;a.run()}}>{a.label}</button>)}</div></details>
}
