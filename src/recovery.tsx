import {Component,type ReactNode} from 'react'
import {read,download} from './storage'
import {exportBackup} from './records'
import {friendlyError} from './ux'

export class RecoveryBoundary extends Component<{children:ReactNode},{failed:boolean,message:string}>{
  state={failed:false,message:''}
  static getDerivedStateFromError(){return {failed:true,message:''}}
  componentDidCatch(){
    document.getElementById('launch')?.remove()
    document.getElementById('root')?.removeAttribute('inert')
    document.title='화면 복구 · Notch'
    document.getElementById('recovery-title')?.focus()
  }
  recover(path:string){location.hash='#/'+path;this.setState({failed:false,message:''})}
  async backup(){
    try{download('Notch-recovery.json',exportBackup(await read()))}
    catch(error){this.setState({message:friendlyError(error)})}
  }
  render(){return this.state.failed?<main className="screen-content" style={{maxWidth:640,margin:'auto',padding:24}}>
    <h1 id="recovery-title" tabIndex={-1}>화면을 열지 못했습니다</h1>
    <p>저장된 기록은 삭제하지 않았습니다. 현재 기록을 먼저 내려받거나 복구 화면을 열어 주세요.</p>
    <button onClick={()=>this.backup()}>저장된 기록 내려받기</button>
    <button onClick={()=>this.recover('backup')}>기록 복구 화면 열기</button>
    <button onClick={()=>this.recover('home')}>홈 다시 열기</button>
    {this.state.message&&<p role="alert">{this.state.message}</p>}
  </main>:this.props.children}
}
