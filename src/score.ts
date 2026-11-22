export type Notation = 'gross' | 'net' | 'relative'
export function grossFromText(text:string, notation:Notation, par:number, handicap:number):number|null {
  const token=text.trim().toUpperCase().replace('−','-')
  if(!token)return null
  const relative=notation==='relative'
  if(!(relative ? /^(E|0|[+-]\d+)$/ : notation==='net' ? /^-?\d+$/ : /^\d+$/).test(token))
    throw Error(relative?'E, +1, −1처럼 파 대비 점수를 입력하세요.':'정수 타수를 입력하세요.')
  const value=(token==='E'?0:Number(token))+(relative?par:notation==='net'?handicap:0)
  if(!Number.isInteger(value)||value<1||value>99)throw Error('환산한 총타는 1~99여야 합니다.')
  return value
}
export function displayScore(gross:number|null,notation:Notation,par:number,handicap:number){
  if(gross===null)return ''
  if(notation==='relative'){const d=gross-par;return d===0?'E':d>0?'+'+d:String(d)}
  return String(gross-(notation==='net'?handicap:0))
}
