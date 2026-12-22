import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function CustomerDialog({title,description,children,onClose,busy=false}: {title:string;description?:string;children:ReactNode;onClose:()=>void;busy?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    const previous=document.activeElement;
    dialog?.showModal();
    return ()=>{dialog?.close(); if(previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});};
  },[]);
  return <dialog ref={ref} className="tc-dialog" aria-labelledby="tc-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
    <div className="tc-dialog-body">
      <button type="button" className="tc-close" aria-label="Close" onClick={onClose} disabled={busy}><X size={20}/></button>
      <header className="tc-heading"><span className="tc-brand">Thaniye</span><h2 id="tc-title">{title}</h2>{description&&<p>{description}</p>}</header>
      {children}
    </div>
  </dialog>;
}
