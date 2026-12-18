import {useEffect,useId,useRef,useState,type ReactNode} from 'react';

type Confirmation={message:string;label:string};
/** Accessible confirmation rendered beside the action, never a browser popup. */
export function useInlineConfirmation(){
  const [pending,setPending]=useState<Confirmation|null>(null);
  const resolver=useRef<((answer:boolean)=>void)|null>(null);
  const trigger=useRef<HTMLElement|null>(null);
  const cancel=useRef<HTMLButtonElement>(null);
  const id=useId();
  useEffect(()=>{if(pending)cancel.current?.focus();},[pending]);
  useEffect(()=>()=>{resolver.current?.(false);resolver.current=null;},[]);
  function ask(message:string,label='Confirm'):Promise<boolean>{
    if(resolver.current)return Promise.resolve(false);
    trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    return new Promise(resolve=>{resolver.current=resolve;setPending({message,label});});
  }
  function settle(answer:boolean){
    const resolve=resolver.current;
    resolver.current=null;
    setPending(null);
    resolve?.(answer);
    if(!answer)requestAnimationFrame(()=>trigger.current?.focus());
  }
  const panel:ReactNode=pending?<div className="tf-inline-confirm" role="group" aria-labelledby={id}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();settle(false);}}}>
    <p id={id}>{pending.message}</p><div className="tf-actions">
      <button ref={cancel} className="tf-secondary" type="button" onClick={()=>settle(false)}>Cancel</button>
      <button type="button" onClick={()=>settle(true)}>{pending.label}</button>
    </div>
  </div>:null;
  return {ask,pending:!!pending,panel};
}

export function InlineConfirmAction({message,label,disabled=false,children,onConfirm}:{message:string;label:string;disabled?:boolean;children:ReactNode;onConfirm:()=>Promise<void>}){
  const confirm=useInlineConfirmation();
  const [running,setRunning]=useState(false);
  const lock=useRef(false);
  const latest=useRef({disabled,onConfirm});latest.current={disabled,onConfirm};
  async function run(){
    if(disabled||lock.current)return;
    lock.current=true;
    try{if(await confirm.ask(message,label)&&!latest.current.disabled){setRunning(true);await latest.current.onConfirm();}}
    finally{lock.current=false;setRunning(false);}
  }
  return <div className="tf-inline-action">
    <button type="button" className="tf-secondary" disabled={disabled||running||confirm.pending} onClick={()=>void run()}>{children}</button>
    {confirm.panel}
  </div>;
}
