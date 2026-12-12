import type {Cell} from './vision.ts'

export type PhotoQuality={skewed:boolean,partial:boolean,weak:number}
export function photoQuality(cells:Cell[],skewed=false,partial=false):PhotoQuality{
  return {skewed,partial,weak:cells.filter(c=>c.value===null||c.confidence<.82).length}
}
export function reviewPhotoQuality(quality:PhotoQuality,count:number):string[]{
  const reasons:string[]=[]
  if(quality.skewed)reasons.push('표의 가로선이 기울어 보입니다.')
  if(quality.partial)reasons.push('표 일부가 잘렸거나 지정한 행·열과 다를 수 있습니다.')
  if(!count)reasons.push('점수 칸을 찾지 못했습니다.')
  else if(quality.weak>=Math.ceil(count/3))reasons.push(count+'칸 중 '+quality.weak+'칸의 숫자가 불확실합니다.')
  return reasons
}

// Detect slope only when a narrow, continuous dark line crosses the grid.
// Five thin sample strips avoid a full second pass through a large bitmap.
// A warning never corrects geometry or approves a score on its own.
export function tiltedGrid(mask:Uint8Array,w:number,h:number,rows:number){
  if(w<80||h<24||w*h!==mask.length)return false
  const pitch=h/Math.max(1,rows),radius=Math.max(2,Math.min(8,Math.round(w*.009)))
  const strips=[.04,.27,.50,.73,.96].map(fraction=>{
    const middle=Math.round(fraction*(w-1)),lines:number[]=[]
    let start=-1
    for(let y=0;y<=h;y++){
      let hits=0
      if(y<h)for(let x=middle-radius;x<=middle+radius;x++){
        const i=y*w+x
        if(mask[i]||mask[i-w]||mask[i+w])hits++
      }
      if(hits>=(2*radius+1)*.72){
        if(start===-1)start=y
      }else if(start!==-1){
        if(y-start<=Math.max(4,Math.min(10,pitch*.17)))lines.push((start+y-1)/2)
        start=-1
      }
      if(lines.length>=32)break
    }
    return lines
  })
  for(const left of strips[0])for(const right of strips[4]){
    const shift=right-left
    if(Math.abs(shift)<Math.max(3,pitch*.055)||Math.abs(shift)>w*.18)continue
    // Different rows from a straight table can also line up diagonally.
    if(strips[4].some(y=>Math.abs(y-left)<=2)&&strips[0].some(y=>Math.abs(y-right)<=2))continue
    const aligned=[1,2,3].filter(i=>strips[i].some(y=>Math.abs(y-(left+shift*i/4))<=2))
    if(aligned.length>=2)return true
  }
  return false
}
