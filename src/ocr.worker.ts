import {recognize} from './vision'
self.onmessage=async({data})=>{
  try{const bitmap=await createImageBitmap(data.file);try{const {cells,canvas,detected,notes}=recognize(bitmap,data.grid,data.holes);const preview=await canvas.convertToBlob({type:'image/jpeg',quality:.82});self.postMessage({cells,preview,detected,notes,width:canvas.width,height:canvas.height})}finally{bitmap.close()}}catch(e){self.postMessage({error:'사진 판독 실패 · '+(e as Error).message})}
}
