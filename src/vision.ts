import {grossFromText,type Notation} from './score.ts'
import {deskewGrid,photoQuality} from './photo-quality.ts'
import {checkPhotoSize} from './photo-limits.ts'
// Local digit reader for ruled, upright score grids. Templates are rendered by
// the worker's own font rasterizer. No model download or network request.
export type Grid={quick?:boolean,layout?:'auto'|'grid'|'personal',seat?:number,notation?:Notation,polarity?:'light'|'dark',pars?:number[],allowances?:number[][],rows:number,cols:number,firstRow:number,firstCol:number,firstHole:number,order:number[],crop:[number,number,number,number],rotate:number,auto:boolean,header?:boolean,total?:boolean}
export type Cell={notation?:Notation,par?:number,raw?:string,hole:number,seat:number,value:number|null,confidence:number,bbox:[number,number,number,number]}
type Box=[number,number,number,number]

export const quickNetWarning='간편 경기는 선수별 핸디를 적용하지 않아 네트 점수를 가져올 수 없습니다. 총타나 파 대비 점수를 사용하세요.'

export function photoMappingError(g:Grid,holes:number):string|undefined {
  const [left,top,right,bottom]=g.crop
  if(g.crop.some(n=>!Number.isFinite(n)||n<0||n>100)||left>=right||top>=bottom)
    return '인식 영역의 왼쪽은 오른쪽보다, 위는 아래보다 작게 지정하세요.'
  if(g.quick&&g.notation==='net')return quickNetWarning
  if(g.layout==='personal')
    return holes===18 ? undefined : '전후반 개인 카드는 18홀 라운드에서 가져오세요.'
  if(!Number.isInteger(g.rows)||g.rows<1||g.rows>12||!Number.isInteger(g.cols)||g.cols<1||g.cols>24||
    !Number.isInteger(g.firstRow)||g.firstRow<0||g.firstRow>=g.rows||!Number.isInteger(g.firstCol)||g.firstCol<0||g.firstCol>=g.cols-Number(!!g.total)||
    !Number.isInteger(g.firstHole)||g.firstHole<0||g.firstHole>=holes)
    return '일반 표의 행·열 수와 시작 위치를 확인하세요.'
}

export function personalScore(raw:string|undefined, notation:Notation='relative', par?:number, handicap=0) {
  if (!raw || (notation==='relative' && par===undefined)) return null
  // This layout omits '+' on positive relative scores, e.g. '2' means '+2'.
  const token=notation==='relative' && /^[1-9]\d?$/.test(raw) ? '+'+raw : raw
  try { return grossFromText(token,notation,par??0,handicap) }
  catch { return null }
}
function groups(on:boolean[]){const ranges:[number,number][]=[];let start=-1
  for(let i=0;i<=on.length;i++){if(on[i]&&start<0)start=i;if(!on[i]&&start>=0){ranges.push([start,i]);start=-1}}return ranges}
function signature(mask:Uint8Array,w:number,h:number,box:Box){
  const [x,y,bw,bh]=box,out:number[]=[]
  for(let j=0;j<24;j++)for(let i=0;i<16;i++){
    let hits=0;for(const dx of [.25,.75])for(const dy of [.25,.75]){
      const px=Math.min(w-1,x+Math.floor((i+dx)*bw/16)),py=Math.min(h-1,y+Math.floor((j+dy)*bh/24))
      hits+=mask[py*w+px]||0
    }out.push(hits/4)
  }return out
}
function boxOf(mask:Uint8Array,w:number,area:Box):Box|null{
  const [x,y,bw,bh]=area;let l=x+bw,t=y+bh,r=-1,b=-1
  for(let j=y;j<y+bh;j++)for(let i=x;i<x+bw;i++)if(mask[j*w+i]){l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j)}
  return r<0?null:[l,t,r-l+1,b-t+1]
}
function binary(data:ImageData,dark=false){
  const gray=new Uint8Array(data.width*data.height),hist=Array<number>(256).fill(0)
  let sum=0;for(let i=0;i<gray.length;i++){const k=i*4,v=Math.round(.299*data.data[k]+.587*data.data[k+1]+.114*data.data[k+2]);gray[i]=v;hist[v]++;sum+=v}
  let left=0,acc=0,best=-1,threshold=120
  for(let i=0;i<255;i++){left+=hist[i];acc+=i*hist[i];if(!left||left===gray.length)continue;const gap=acc/left-(sum-acc)/(gray.length-left),score=left*(gray.length-left)*gap*gap;if(score>best){best=score;threshold=i}}
  return gray.map(x=>Number(dark?x>threshold:x<=Math.min(210,threshold)))
}
let templates:{digit:string,sig:number[],ratio:number}[]|undefined
function digits(){if(templates)return templates
  templates=[];const c=new OffscreenCanvas(90,90),ctx=c.getContext('2d',{willReadFrequently:true})!
  for(const font of ['Arial','Georgia','monospace','sans-serif'])for(const weight of ['normal','bold'])for(const digit of '0123456789E+-'){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,90,90);ctx.fillStyle='#000';ctx.font=weight+' 60px '+font;ctx.fillText(String(digit),10,70)
    const mask=binary(ctx.getImageData(0,0,90,90)),b=boxOf(mask,90,[0,0,90,90])!;templates.push({digit,sig:signature(mask,90,90,b),ratio:b[2]/b[3]})
  }return templates
}
function readCell(mask:Uint8Array,w:number,h:number,area:Box,maxDigits=2,notation?:Notation){
  const b=boxOf(mask,w,area);if(!b||b[3]<5)return {value:null,confidence:0}
  const [x,y,bw,bh]=b,ink=Array.from({length:bw},(_,i)=>{for(let j=y;j<y+bh;j++)if(mask[j*w+x+i])return true;return false})
  const parts=groups(ink).filter(([l,r])=>{
    if(r-l>1)return true
    const piece=boxOf(mask,w,[x+l,y,1,bh])
    return piece!==null&&piece[3]>2
  });if(!parts.length||parts.length>maxDigits)return {value:null,confidence:0}
  let raw='',confidence=1
  for(const [l,r] of parts){
    const part=boxOf(mask,w,[x+l,y,r-l,bh])!,sig=signature(mask,w,h,part),ratio=part[2]/part[3]
    let best=Infinity,chosen=''
    for(const t of digits()){
      if(!/[0-9]/.test(t.digit)&&!(notation==='relative'||(notation==='net'&&t.digit==='-')))continue
      const distance=sig.reduce((acc,n,i)=>acc+Math.abs(n-t.sig[i]),0)/sig.length+.07*Math.abs(Math.log(ratio/t.ratio))
      if(distance<best){best=distance;chosen=t.digit}
    }raw+=chosen;confidence=Math.min(confidence,Math.max(0,1-best))
  }
  const value=Number(raw)
  return {raw:confidence>.55?raw:undefined,value:value>=1&&value<10**maxDigits&&confidence>.55?value:null,confidence}
}
function boundaries(mask:Uint8Array,w:number,h:number,vertical:boolean){
  const length=vertical?w:h,cross=vertical?h:w
  const flags=Array.from({length},(_,p)=>{let ink=0;for(let q=0;q<cross;q++)ink+=mask[vertical?q*w+p:p*w+q];return ink>cross*.48})
  return groups(flags).map(([a,b])=>Math.floor((a+b-1)/2))
}
// Compare like with like. Net and relative scores are printed before
// handicap or par is added. An unreadable cell is never worth zero.
export function checkPrintedTotal(cells:Pick<Cell,'raw'|'value'>[],total:string|undefined){
  const printed=(token:string|undefined)=>token==='E'?0:token&&/^[+-]?\d+$/.test(token)?Number(token):NaN
  const sum=cells.length&&cells.every(c=>c.value!==null&&Number.isInteger(printed(c.raw)))
    ?cells.reduce((n,c)=>n+printed(c.raw),0):null
  return {sum,verified:sum!==null&&sum===printed(total)}
}

// Personal digital cards have two contrasting hole headers separated by Par, Score,
// Putt and Sensor rows. Locate the headers before interpreting any numbers.
function readPersonalCard(data:ImageData, g:Grid, ox:number, oy:number){
  const {width:w,height:h}=data,pixels=data.data
  const luminance=(i:number)=>{
    const value=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]
    return g.polarity==='dark'?255-value:value
  }
  const headerPixel=(x:number,y:number)=>luminance(4*(y*w+x))<148
  const bands=groups(Array.from({length:h},(_,y)=>{
    let hits=0;for(let x=0;x<w;x+=4)if(headerPixel(x,y))hits++
    return hits*4>w*.64
  })).filter(([a,b])=>b-a>w*.025&&b-a<w*.13)
  if(bands.length!==2)return null
  const [[start,end],[back,backEnd]]=bands,pitch=(back-start)/5
  if(pitch<(end-start)*.82||pitch>(end-start)*1.6||Math.abs((backEnd-back)-(end-start))>pitch*.25)return null
  const spans=groups(Array.from({length:w},(_,x)=>headerPixel(x,Math.min(end-1,start+8))))
  if(!spans.length)return null
  const left=spans[0][0],right=spans.at(-1)![1],width=right-left
  // Separators isolate the row label and total. Decorative icons are colored;
  // retain only neutral score ink in the central part of each cell.
  const first=left+width*.12,last=left+width*.913,column=(last-first)/9
  const ink=new Uint8Array(w*h)
  for(let i=0;i<ink.length;i++){
    const k=i*4, r=pixels[k],green=pixels[k+1],b=pixels[k+2]
    ink[i]=Number(Math.max(r,green,b)-Math.min(r,green,b)<22&&luminance(k)<185)
  }
  const cells:Cell[]=[],notes:string[]=[]
  let uncheckedTotals=0
  const notation=g.notation??'relative', seat=g.seat??0
  for(const [half,top] of [start,back].entries()){
    const section:Cell[]=[]
    const read=(x:number,y:number,bw:number,bh:number,notation?:Notation)=>{
      const box:Box=[Math.round(x-bw/2),Math.round(y-bh/2),Math.round(bw),Math.round(bh)]
      if(box[0]<0||box[1]<0||box[0]+box[2]>w||box[1]+box[3]>h)return {raw:undefined,value:null,confidence:0}
      return readCell(ink,w,h,box,3,notation)
    }
    for(let j=0;j<9;j++){
      const x=first+(j+.5)*column,y=top+pitch*2.46,hole=half*9+j
      const par=read(x,top+pitch*1.44,column*.61,pitch*.55).value
      const candidate=read(x,y,column*.62,pitch*.57,notation)
      const raw=candidate.raw
      const cardPar=par!==null&&par>=3&&par<=6 ? par : undefined
      const value=personalScore(raw,notation,cardPar,g.allowances?.[hole]?.[seat]??0)
      section.push({hole,seat,raw,notation,par:cardPar,value,confidence:candidate.confidence,bbox:[ox+Math.round(x-column/2),oy+Math.round(y-pitch/2),Math.round(column),Math.round(pitch)]})
    }
    const scoreTotal=read((right+last)/2,top+pitch*2.46,column*.73,pitch*.55,notation).raw
    const {sum,verified}=checkPrintedTotal(section,scoreTotal)
    const label={relative:'상대타',gross:'총타',net:'Net'}[notation]
    if(!verified)uncheckedTotals++
    notes.push((half?'후반':'전반')+' '+label+' 합 '+(sum??'미확정')+' / 원본 '+(scoreTotal??'판독 보류')+' · '+(verified?'일치':'확인 필요'))
    cells.push(...section)
  }
  if(cells.filter(c=>c.par!==undefined).length<14)return null
  return {cells,notes,uncheckedTotals}
}

// A player's first few scores can look like printed hole numbers. Never
// shift the roster on a prefix alone or when a player row would disappear.
export function findHoleHeader(rows:(number|null)[][],rowCount:number,g:Pick<Grid,'firstRow'|'rows'|'order'|'cols'|'firstCol'|'total'>,holes:number){
  const players=g.order.length
  const columns=g.cols-g.firstCol-Number(!!g.total)
  let best:{row:number,col:number,hole:number,length:number}|undefined
  let ambiguous=false
  for(const [row,numbers] of rows.entries()){
    const end=numbers.length-Number(!!g.total)
    // A cut or misread leading digit can leave a convincing sequence even
    // when a cropped player row makes the height look exactly right.
    for(const start of [1,10]){
      const width=Math.min(columns,holes-start+1,9)
      if(width<3)continue
      for(let offset=-2;offset+width<=end+2;offset++){
        let hits=0
        for(let j=0;j<width;j++)if(numbers[offset+j]===start+j&&offset+j<end)hits++
        if(hits>=Math.max(2,width-2)&&hits<width)ambiguous=true
      }
    }
    for(let col=0;col<end;col++){
      const start=numbers[col];if(start!==1&&start!==10)continue
      let length=1
      while(col+length<end&&start+length<=holes&&numbers[col+length]===start+length)length++
      if(length<3)continue
      const expected=Math.min(columns,holes-start+1)
      if(length<expected){
        // On an otherwise matching score grid, e.g. 1 2 3 4 4 4 4 4 4,
        // the rest of the row contradicts the supposed header.
        const tail=numbers.slice(col+length,col+expected)
        if(rowCount===g.rows&&col+expected<=end&&tail.every((v,i)=>v!==null&&v!==start+length+i))continue
        ambiguous=true
      }else if(rowCount-row-1-g.firstRow!==players){
        // A later number sequence cannot repair an earlier full header
        // with extra or missing players.
        return 'ambiguous'
      }else if(!best||length>best.length)best={row,col,hole:start-1,length}
    }
  }
  // Without a reliable header, unexpected rows (e.g. PAR) must not
  // be divided evenly across the roster by the fallback grid.
  return best??(ambiguous||rowCount>g.rows||rowCount>g.firstRow+players?'ambiguous':undefined)
}

export function recognize(bitmap:ImageBitmap,g:Grid,holes:number){
  checkPhotoSize(bitmap)
  const error=photoMappingError(g,holes)
  if(error)throw Error(error)
  const angle=((g.rotate%4)+4)%4,scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height)),iw=Math.max(1,Math.round(bitmap.width*scale)),ih=Math.max(1,Math.round(bitmap.height*scale))
  const canvas=new OffscreenCanvas(angle%2?ih:iw,angle%2?iw:ih),ctx=canvas.getContext('2d',{willReadFrequently:true})!
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/2);ctx.drawImage(bitmap,-iw/2,-ih/2,iw,ih)
  const [left,top,right,bottom]=g.crop
  const ox=Math.floor(left*canvas.width/100),oy=Math.floor(top*canvas.height/100)
  const w=Math.max(1,Math.floor(right*canvas.width/100)-ox),h=Math.max(1,Math.floor(bottom*canvas.height/100)-oy)
  const pixels=ctx.getImageData(ox,oy,w,h)
  if(g.layout==='personal'||g.layout==='auto'){
    const result=readPersonalCard(pixels,g,ox,oy)
    if(result){if(holes!==18)throw Error('전후반 개인 카드는 18홀 라운드에서 가져오세요.')
      const partial=result.cells.some(({bbox:[x,y,bw,bh]})=>x<ox||y<oy||x+bw>ox+w||y+bh>oy+h)
      return {cells:result.cells,notes:result.notes,canvas,detected:[9,2],quality:{...photoQuality(result.cells,false,partial),uncheckedTotals:result.uncheckedTotals}}}
    if(g.layout==='personal')throw Error('두 구간의 홀 헤더를 찾지 못했습니다. 표 영역을 확인하거나 일반 표를 선택하세요.')
  }
  const {mask,skewed,shifts}=deskewGrid(binary(pixels,g.polarity==='dark'),w,h,g.rows,g.auto)
  const bx=boundaries(mask,w,h,true),by=boundaries(mask,w,h,false)
  const fallback=(n:number,len:number)=>Array.from({length:n+1},(_,i)=>Math.round(i*len/n))
  let xs=g.auto&&bx.length===g.cols+1?bx:fallback(g.cols,w)
  let ys=g.auto&&by.length===g.rows+1?by:fallback(g.rows,h)
  let firstRow=g.firstRow,firstCol=g.firstCol,firstHole=g.firstHole,endCol=xs.length-1-(g.total?1:0)
  const notes:string[]=[]
  let uncheckedTotals=0,clipped=false,checkRows=false
  function area(x:number[],y:number[],col:number,row:number):Box|null{
    const cw=x[col+1]-x[col],ch=y[row+1]-y[row],mx=Math.max(2,Math.floor(cw*.07)),my=Math.max(2,Math.floor(ch*.08))
    return cw>mx*2&&ch>my*2?[x[col]+mx,y[row]+my,cw-2*mx,ch-2*my]:null
  }
  const unsupportedTilt=skewed&&!shifts
  if(g.auto&&!unsupportedTilt&&g.header&&by.length>=2){
    const readable=bx.length>=4&&bx.length<=25&&by.length<=15
    const rows=readable?by.slice(0,Math.min(4,Math.max(1,by.length-2))).map((_,row)=>
      bx.slice(0,-1).map((_,col)=>{const b=area(bx,by,col,row);return b?readCell(mask,w,h,b).value:null})) : []
    const best=findHoleHeader(rows,by.length-1,g,holes)
    if(best==='ambiguous'){
      return {cells:[],canvas,notes,detected:[bx.length-1,by.length-1],quality:{...photoQuality([],skewed,true),corrected:!!shifts,ambiguousRows:true}}
    }
    if(best){checkRows=true;xs=bx;ys=by;firstRow=best.row+1+g.firstRow;firstCol=best.col;firstHole=best.hole;endCol=firstCol+best.length;notes.push('인식한 홀 번호 '+(firstHole+1)+'~'+(firstHole+best.length)+' · 선수 행을 원본과 대조하세요.')}
  }
  const cells:Cell[]=[]
  for(let k=0;k<g.order.length;k++){
    const row=firstRow+k;if(row>=ys.length-1)continue
    const rowCells:Cell[]=[]
    for(let j=firstCol;j<endCol;j++){
      const hole=firstHole+j-firstCol;if(hole>=holes)break
      const b=area(xs,ys,j,row);if(!b)continue
      const notation=g.notation??'gross'
      // A cut digit can look like a different whole digit. Check the actual
      // source edge inside the score area, excluding adjacent grid rules.
      let cutInk=false
      if(shifts)for(let x=b[0];x<b[0]+b[2];x++){
        const edge=(shifts[x]>0?h-1:0)-shifts[x]
        if(edge>=b[1]&&edge<b[1]+b[3]&&mask[edge*w+x]){cutInk=true;break}
      }
      const seen=unsupportedTilt||cutInk?{value:null,raw:undefined,confidence:0}:readCell(mask,w,h,b,notation==='gross'?2:3,notation)
      let value:number|null=null
      if(seen.raw){try{value=grossFromText(seen.raw,notation,g.pars?.[hole]??4,g.allowances?.[hole]?.[g.order[k]]??0)}catch{/* Unrecognized tokens remain reviewable. */}}
      // The review thumbnail is a crop of the original (unwarped) photo.
      const start=shifts?.[xs[j]]??0,end=shifts?.[xs[j+1]-1]??0
      const top=ys[row]+Math.min(start,end),bottom=ys[row+1]+Math.max(start,end)
      const cut=top<0||bottom>h
      if(cut)clipped=true
      const bbox:Box=[ox+xs[j],oy+Math.max(0,top),xs[j+1]-xs[j],Math.min(h,bottom)-Math.max(0,top)]
      rowCells.push({hole,seat:g.order[k],notation,bbox,...seen,value})
    }
    if(g.total){
      const bbox=area(xs,ys,xs.length-2,row)
      const total=bbox?readCell(mask,w,h,bbox,4,g.notation).raw:undefined
      const complete=rowCells.length===endCol-firstCol
      const {sum,verified}=checkPrintedTotal(complete?rowCells:[],total)
      if(!verified)uncheckedTotals++
      notes.push((k+1)+'번째 선수 '+(sum===null||!total?'합계 판독 보류':(verified?'합계 일치':'합계 불일치')+' · 셀 합 '+sum+' / 사진 '+total))
    }
    cells.push(...rowCells)
  }
  const incomplete=(count:number,expected:number)=>(count>0||Math.max(bx.length,by.length)>=3)&&count<expected+1
  const partial=(g.auto&&(incomplete(bx.length,g.cols)||incomplete(by.length,g.rows)))||
    cells.length<Math.min(g.order.length,g.rows-g.firstRow)*Math.min(holes-firstHole,g.cols-g.firstCol-Number(!!g.total))
  return {cells,canvas,notes,detected:[xs.length-1,ys.length-1],quality:{...photoQuality(cells,skewed,partial||clipped),corrected:!!shifts,uncheckedTotals,checkRows}}
}
