import {useEffect,useRef} from 'react'
export function RouteMenu({actions}:{actions:{key:string,label:string,destination?:string,run:()=>void}[]}){
 const ref=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{const close=(e:PointerEvent|KeyboardEvent)=>{const node=ref.current;if(!node?.open)return;if(e instanceof KeyboardEvent){if(e.key!=='Escape')return;e.preventDefault();node.open=false;node.querySelector('summary')?.focus()}else if(!node.contains(e.target as Node))node.open=false};document.addEventListener('pointerdown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)}},[])
 return <details ref={ref} className="route-menu"><summary>메뉴</summary><div>
   {actions.map(a=><button key={a.key} aria-label={a.label} aria-describedby={a.destination?'menu-'+a.key:undefined}
     onClick={()=>{if(ref.current)ref.current.open=false;a.run()}}>
     {a.label}{a.destination&&<small id={'menu-'+a.key} className="menu-context">{a.destination}</small>}
   </button>)}
 </div></details>
}
