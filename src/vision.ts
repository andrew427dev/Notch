// Local digit reader for ruled, upright score grids. Templates are rendered by
// the worker's own font rasterizer. No model download or network request.
export type Grid={rows:number,cols:number,firstRow:number,firstCol:number,firstHole:number,order:number[],crop:[number,number,number,number],rotate:number,auto:boolean}
export type Cell={hole:number,seat:number,value:number|null,confidence:number,bbox:[number,number,number,number]}
type Box=[number,number,number,number]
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
function binary(data:ImageData){
  const gray=new Uint8Array(data.width*data.height),hist=Array<number>(256).fill(0)
  let sum=0;for(let i=0;i<gray.length;i++){const k=i*4,v=Math.round(.299*data.data[k]+.587*data.data[k+1]+.114*data.data[k+2]);gray[i]=v;hist[v]++;sum+=v}
  let left=0,acc=0,best=-1,threshold=120
  for(let i=0;i<255;i++){left+=hist[i];acc+=i*hist[i];if(!left||left===gray.length)continue;const gap=acc/left-(sum-acc)/(gray.length-left),score=left*(gray.length-left)*gap*gap;if(score>best){best=score;threshold=i}}
  return gray.map(x=>Number(x<=Math.min(210,threshold)))
}
let templates:{digit:number,sig:number[],ratio:number}[]|undefined
function digits(){if(templates)return templates
  templates=[];const c=new OffscreenCanvas(90,90),ctx=c.getContext('2d',{willReadFrequently:true})!
  for(const font of ['Arial','Georgia','monospace','sans-serif'])for(const weight of ['normal','bold'])for(let digit=0;digit<=9;digit++){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,90,90);ctx.fillStyle='#000';ctx.font=weight+' 60px '+font;ctx.fillText(String(digit),10,70)
    const mask=binary(ctx.getImageData(0,0,90,90)),b=boxOf(mask,90,[0,0,90,90])!;templates.push({digit,sig:signature(mask,90,90,b),ratio:b[2]/b[3]})
  }return templates
}
function readCell(mask:Uint8Array,w:number,h:number,area:Box){
  const b=boxOf(mask,w,area);if(!b||b[3]<5)return {value:null,confidence:0}
  const [x,y,bw,bh]=b,ink=Array.from({length:bw},(_,i)=>{for(let j=y;j<y+bh;j++)if(mask[j*w+x+i])return true;return false})
  const parts=groups(ink);if(parts.length>2)return {value:null,confidence:0}
  let value=0,confidence=1
  for(const [l,r] of parts){
    const part=boxOf(mask,w,[x+l,y,r-l,bh])!,sig=signature(mask,w,h,part),ratio=part[2]/part[3]
    let best=Infinity,chosen=0
    for(const t of digits()){
      const distance=sig.reduce((acc,n,i)=>acc+Math.abs(n-t.sig[i]),0)/sig.length+.07*Math.abs(Math.log(ratio/t.ratio))
      if(distance<best){best=distance;chosen=t.digit}
    }value=value*10+chosen;confidence=Math.min(confidence,Math.max(0,1-best))
  }return {value:value>=1&&value<=99&&confidence>.55?value:null,confidence}
}
function boundaries(mask:Uint8Array,w:number,h:number,vertical:boolean){
  const length=vertical?w:h,cross=vertical?h:w
  const flags=Array.from({length},(_,p)=>{let ink=0;for(let q=0;q<cross;q++)ink+=mask[vertical?q*w+p:p*w+q];return ink>cross*.48})
  return groups(flags).map(([a,b])=>Math.floor((a+b-1)/2))
}
export function recognize(bitmap:ImageBitmap,g:Grid,holes:number){
  if(!Number.isInteger(g.rows)||g.rows<1||g.rows>12||!Number.isInteger(g.cols)||g.cols<1||g.cols>24||
    !Number.isInteger(g.firstRow)||g.firstRow<0||g.firstRow>=g.rows||!Number.isInteger(g.firstCol)||g.firstCol<0||g.firstCol>=g.cols||
    !Number.isInteger(g.firstHole)||g.firstHole<0||g.firstHole>=holes||g.crop.some(n=>!Number.isFinite(n)||n<0||n>100))throw Error('표 크기, 시작 위치와 범위를 확인하세요.')
  const angle=((g.rotate%4)+4)%4,scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height)),iw=Math.max(1,Math.round(bitmap.width*scale)),ih=Math.max(1,Math.round(bitmap.height*scale))
  const canvas=new OffscreenCanvas(angle%2?ih:iw,angle%2?iw:ih),ctx=canvas.getContext('2d',{willReadFrequently:true})!
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/2);ctx.drawImage(bitmap,-iw/2,-ih/2,iw,ih)
  const [left,top,right,bottom]=g.crop
  if(left>=right||top>=bottom)throw Error('표 범위의 시작과 끝을 확인하세요.')
  const ox=Math.floor(left*canvas.width/100),oy=Math.floor(top*canvas.height/100)
  const w=Math.max(1,Math.floor(right*canvas.width/100)-ox),h=Math.max(1,Math.floor(bottom*canvas.height/100)-oy)
  const mask=binary(ctx.getImageData(ox,oy,w,h))
  const bx=boundaries(mask,w,h,true),by=boundaries(mask,w,h,false)
  const fallback=(n:number,len:number)=>Array.from({length:n+1},(_,i)=>Math.round(i*len/n))
  const xs=g.auto&&bx.length===g.cols+1?bx:fallback(g.cols,w)
  const ys=g.auto&&by.length===g.rows+1?by:fallback(g.rows,h)
  const cells:Cell[]=[]
  for(let k=0;k<g.order.length;k++){const row=g.firstRow+k;if(row<0||row>=ys.length-1)continue
    for(let j=g.firstCol;j<xs.length-1;j++){const hole=g.firstHole+j-g.firstCol;if(hole>=holes)break
      const cw=xs[j+1]-xs[j],ch=ys[row+1]-ys[row],mx=Math.max(2,Math.floor(cw*.07)),my=Math.max(2,Math.floor(ch*.08))
      if(cw<=mx*2||ch<=my*2)continue
      const area:Box=[xs[j]+mx,ys[row]+my,cw-2*mx,ch-2*my]
      cells.push({hole,seat:g.order[k],bbox:[ox+xs[j],oy+ys[row],cw,ch],...readCell(mask,w,h,area)})
    }
  }
  return {cells,canvas,detected:[xs.length-1,ys.length-1]}
}
