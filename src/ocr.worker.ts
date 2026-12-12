import {recognize} from './vision'
import {photoDimensions} from './photo-limits'
self.onmessage=async({data})=>{
  try{photoDimensions(await data.file.arrayBuffer());const bitmap=await createImageBitmap(data.file);try{const {cells,canvas,detected,notes,quality}=recognize(bitmap,data.grid,data.holes);const preview=await canvas.convertToBlob({type:'image/jpeg',quality:.82});self.postMessage({cells,preview,detected,notes,quality,width:canvas.width,height:canvas.height})}finally{bitmap.close()}}catch(e){self.postMessage({error:'사진 판독 실패 · '+(e as Error).message})}
}
