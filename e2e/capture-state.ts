import {test,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

export async function captureState(page:Page,nodeId:string){
  await mkdir('qa-screens',{recursive:true})
  await page.screenshot({path:`qa-screens/state-${nodeId.replace(':','-')}-${test.info().project.name}.png`,fullPage:true})
}
