import {test} from '@playwright/test'

test.afterEach(async({page},info)=>{
  if(info.status===info.expectedStatus)return
  const diagnostics=await page.evaluate(async()=>{
    const measure=()=>({width:innerWidth,rootWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,scrollX,visualWidth:visualViewport?.width,
      nodes:[document.documentElement,document.body,...document.querySelectorAll('body *')].flatMap(el=>{
        const e=el as HTMLElement,s=getComputedStyle(el),r=e.getBoundingClientRect();
        return e.scrollWidth>e.clientWidth+1?[{tag:e.tagName,cls:e.className,id:e.id,client:e.clientWidth,scroll:e.scrollWidth,rect:[r.left,r.right,r.width],overflow:s.overflowX,display:s.display,grid:s.gridTemplateColumns,text:e.textContent?.slice(0,65)}]:[]
      })})
    const baseline=measure(),experiments=[]
    const styles=[
      ['clip-select-field','.photo-source .field:has(>select),.result-settlement .ledger-box label{overflow:hidden;padding:6px;margin:-6px}'],
      ['native-select','select{appearance:none!important}'],
      ['hide-select','select{display:none!important}'],
      ['hide-overflow-select','select{overflow:hidden!important}'],
      ['fixed-grid','.photo-source details[open],.photo-source fieldset,.result-share[open]{grid-template-columns:minmax(0,1fr)}'],
      ['block-details','.photo-source details[open],.result-share[open]{display:block}'],
      ['clip-details','.photo-source details,.result-share{overflow:clip}'],
      ['clip-inputs','input,select,textarea{overflow:clip;min-width:0;max-width:100%}'],
      ['clip-figure','.crop-preview,.share-image{overflow:clip}']
    ]
    for(const [name,css] of styles){const style=document.createElement('style');style.textContent=css;document.head.append(style);await new Promise(requestAnimationFrame);experiments.push({name,...measure()});style.remove()}
    return {baseline,experiments}
  })
  console.log('OVERFLOW_DIAGNOSTICS '+JSON.stringify({test:info.title,...diagnostics}))
})
