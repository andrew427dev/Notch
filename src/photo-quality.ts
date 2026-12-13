import type {Cell} from './vision.ts'

export type PhotoQuality={skewed:boolean,partial:boolean,weak:number,corrected?:boolean,uncheckedTotals?:number,ambiguousRows?:boolean,checkRows?:boolean}
export function photoQuality(cells:Cell[],skewed=false,partial=false):PhotoQuality{
  return {skewed,partial,weak:cells.filter(c=>c.value===null||c.confidence<.82).length}
}
export function reviewPhotoQuality(quality:PhotoQuality,count:number):string[]{
  const reasons:string[]=[]
  if(quality.skewed)reasons.push(quality.corrected?'가로선 기울기를 보정했습니다. 원본과 각 칸을 대조하세요.':'표의 가로선이 기울어 보입니다. 정면에서 다시 촬영하세요.')
  if(quality.ambiguousRows){
    reasons.push('홀 번호와 선수 행을 구분할 수 없어 판독을 보류했습니다. 모든 선수 행과 홀 번호가 보이는지 확인하세요. 홀 번호 아래 PAR 행이 한 줄 있으면 ‘첫 선수 행’을 2로 설정하세요. 홀 번호가 잘렸다면 점수 영역만 지정하고 ‘인쇄된 홀 번호로 전·후반 찾기’를 해제하세요.')
    return reasons
  }
  if(quality.checkRows)reasons.push('PAR 행이 선수 점수로 잘못 읽힐 수 있습니다. 원본에서 모든 선수 행이 보이는지, 순서가 맞는지 확인하세요.')
  if(quality.partial)reasons.push('표 일부가 잘렸거나 지정한 행·열과 다를 수 있습니다. 인식 영역을 확인하세요.')
  if(quality.uncheckedTotals)reasons.push('사진의 합계와 대조하지 못한 구간이 '+quality.uncheckedTotals+'개입니다. 잘못 읽은 총타는 직접 입력하세요.')
  if(!count)reasons.push('점수 칸을 찾지 못했습니다. 표 전체가 보이도록 영역을 지정하세요.')
  else if(quality.weak>=Math.ceil(count/3))reasons.push(count+'칸 중 '+quality.weak+'칸의 숫자가 불확실합니다. 흐리거나 잘린 칸은 직접 입력하세요.')
  return reasons
}

type Rule={rise:number,offset:number,row:number}
// Five narrow strips nominate lines. Verify ink between them so that a
// diagonal sequence of unrelated digits cannot trigger a correction.
function slopingRules(mask:Uint8Array,w:number,h:number,rows:number):Rule[]{
  if(w<80||h<24||w*h!==mask.length||!Number.isInteger(rows)||rows<1)return []
  const pitch=(h-1)/rows,radius=Math.max(2,Math.min(8,Math.round(w*.009)))
  const strips=[.04,.27,.50,.73,.96].map(fraction=>{
    const middle=Math.round(fraction*(w-1)),lines:number[]=[]
    let start=-1
    for(let y=0;y<=h;y++){
      let hits=0
      if(y<h)for(let x=middle-radius;x<=middle+radius;x++){
        const i=y*w+x
        if(mask[i]||mask[i-w]||mask[i+w])hits++
      }
      if(hits>=(2*radius+1)*.65){
        if(start===-1)start=y
      }else if(start!==-1){
        if(y-start<=Math.max(4,Math.min(10,pitch*.17)))lines.push((start+y-1)/2)
        start=-1
      }
      if(lines.length>=32)break
    }
    return {middle,lines}
  })
  const rules:Rule[]=[]
  for(const left of strips[0].lines)for(const right of strips[4].lines){
    const shift=right-left
    if(Math.abs(shift)<Math.max(3,pitch*.055)||Math.abs(shift)>w*.18)continue
    // Different rows from a straight table can also line up diagonally.
    if(strips[4].lines.some(y=>Math.abs(y-left)<=2)&&strips[0].lines.some(y=>Math.abs(y-right)<=2))continue
    const aligned=[1,2,3].filter(i=>strips[i].lines.some(y=>Math.abs(y-(left+shift*i/4))<=2))
    if(aligned.length<2)continue
    const slope=shift/(strips[4].middle-strips[0].middle),intercept=left-slope*strips[0].middle
    let hits=0
    for(let i=0;i<100;i++){
      const x=Math.round((i+.5)*(w-1)/100),y=Math.round(intercept+slope*x),p=y*w+x
      if(y>=0&&y<h&&(mask[p]||mask[p-w]||mask[p+w]))hits++
    }
    if(hits<65)continue
    const row=Math.round((left+right)/(2*pitch))
    rules.push({rise:slope*(w-1),offset:intercept-row*pitch,row})
  }
  return rules
}

export function tiltedGrid(mask:Uint8Array,w:number,h:number,rows:number){
  return slopingRules(mask,w,h,rows).length!==0
}

// Correct only a small, uniform vertical shear. A single line, inconsistent
// spacing, perspective, or an explicit manual grid is warning-only. Keep the
// preview untouched and return source offsets for each corrected column.
export function deskewGrid(mask:Uint8Array,w:number,h:number,rows:number,auto:boolean){
  const rules=slopingRules(mask,w,h,rows)
  const unchanged={mask,skewed:rules.length>0,shifts:null}
  if(!auto||new Set(rules.map(r=>r.row)).size<2)return unchanged
  const rise=rules.reduce((n,r)=>n+r.rise,0)/rules.length
  const offset=rules.reduce((n,r)=>n+r.offset,0)/rules.length
  const pitch=(h-1)/rows
  if(Math.abs(rise)>Math.min(w*.12,pitch*.6)||Math.max(Math.abs(offset),Math.abs(offset+rise))>pitch*.6||
     rules.some(r=>Math.abs(r.rise-rise)>2||Math.abs(r.offset-offset)>2))return unchanged
  const shifts=Int16Array.from({length:w},(_,x)=>Math.round(offset+rise*x/(w-1)))
  const corrected=new Uint8Array(w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sourceY=y+shifts[x]
    if(sourceY>=0&&sourceY<h)corrected[y*w+x]=mask[sourceY*w+x]
  }
  return {mask:corrected,skewed:true,shifts}
}
