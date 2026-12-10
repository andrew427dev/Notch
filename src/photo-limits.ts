// Bounds apply before browser image decode and again inside the OCR worker.
// They limit allocations; they are not a promise about any device's free RAM.
export const PHOTO_LIMITS={fileBytes:16*1024*1024,totalBytes:48*1024*1024,filePixels:24_000_000,totalPixels:48_000_000,edge:10_000,count:12,prepareMs:15_000,scanMs:30_000} as const
export type PhotoSize={width:number,height:number}
export function checkPhotoSize({width,height}:PhotoSize){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>PHOTO_LIMITS.edge||height>PHOTO_LIMITS.edge||width*height>PHOTO_LIMITS.filePixels)
    throw Error('사진은 2,400만 화소 이하, 가로·세로 각각 10,000px 이하로 줄여 선택하세요.')
  return {width,height}
}
export function photoDimensions(buffer:ArrayBuffer):PhotoSize{
  const a=new Uint8Array(buffer),v=new DataView(buffer),ascii=(start:number,length:number)=>String.fromCharCode(...a.subarray(start,start+length))
  let size:PhotoSize|undefined
  if(a.length>=24&&ascii(1,3)==='PNG'&&a[0]===137&&ascii(12,4)==='IHDR'){
    size={width:v.getUint32(16),height:v.getUint32(20)}
    for(let offset=8;offset+12<=a.length;){
      const length=v.getUint32(offset),kind=ascii(offset+4,4)
      if(kind==='acTL')throw Error('움직이는 사진은 정지 이미지 PNG·JPEG·WebP로 저장해 선택하세요.')
      if(length>a.length-offset-12)break
      offset+=length+12
    }
  }else if(a.length>=4&&a[0]===255&&a[1]===216){
    for(let offset=2;offset+4<=a.length;){
      if(a[offset++]!==255)break
      while(offset<a.length&&a[offset]===255)offset++
      const marker=a[offset++]
      if(marker===217||marker===218)break
      if(marker===1||(marker>=208&&marker<=215))continue
      if(offset+2>a.length)break
      const length=v.getUint16(offset)
      if(length<2||offset+length>a.length)break
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=8){size={height:v.getUint16(offset+3),width:v.getUint16(offset+5)};break}
      offset+=length
    }
  }else if(a.length>=30&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'){
    const kind=ascii(12,4),u24=(offset:number)=>a[offset]+a[offset+1]*256+a[offset+2]*65536
    if(kind==='VP8X'){
      if(a[20]&2)throw Error('움직이는 사진은 정지 이미지 PNG·JPEG·WebP로 저장해 선택하세요.')
      size={width:u24(24)+1,height:u24(27)+1}
    }else if(kind==='VP8 '&&a[23]===157&&a[24]===1&&a[25]===42)size={width:v.getUint16(26,true)&16383,height:v.getUint16(28,true)&16383}
    else if(kind==='VP8L'&&a[20]===47){const bits=v.getUint32(21,true);size={width:(bits&16383)+1,height:((bits>>>14)&16383)+1}}
  }
  if(!size)throw new DOMException('사진 크기를 안전하게 확인할 수 없습니다. 정지 이미지 JPEG·PNG·WebP로 저장해 다시 선택하세요.','NotSupportedError')
  return checkPhotoSize(size)
}

export type Crop=[number,number,number,number]
export function photoTask<T>(task:Promise<T>,signal:AbortSignal,timeoutMs:number,message:string):Promise<T>{
  return new Promise((resolve,reject)=>{
    let finished=false
    const finish=(error?:unknown,value?:T)=>{if(finished)return;finished=true;clearTimeout(timer);signal.removeEventListener('abort',abort);error?reject(error):resolve(value!)}
    const abort=()=>finish(new DOMException('사진 처리를 취소했습니다.','AbortError'))
    const timer=setTimeout(()=>finish(Error(message)),timeoutMs)
    signal.addEventListener('abort',abort,{once:true})
    if(signal.aborted)abort()
    task.then(value=>finish(undefined,value),finish)
  })
}
export function moveCropCorner(crop:Crop,corner:number,x:number,y:number):Crop{
  const values=crop.map((value,index)=>Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):index<2?0:100)
  const left=Math.min(values[0],values[2],99),top=Math.min(values[1],values[3],99)
  const next:Crop=[left,top,Math.max(left+1,values[0],values[2]),Math.max(top+1,values[1],values[3])]
  if(!Number.isInteger(corner)||corner<0||corner>3||!Number.isFinite(x)||!Number.isFinite(y))return next
  const right=corner===1||corner===2,bottom=corner>=2
  next[right?2:0]=Math.round(Math.max(right?next[0]+1:0,Math.min(right?100:next[2]-1,x)))
  next[bottom?3:1]=Math.round(Math.max(bottom?next[1]+1:0,Math.min(bottom?100:next[3]-1,y)))
  return next
}
