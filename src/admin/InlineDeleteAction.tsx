import {useEffect,useId,useRef,useState} from 'react';
import {Trash2} from 'lucide-react';

/** Deliberate two-click destructive action, rendered in the affected row.
 * No modal, browser confirm, overlay or optimistic database deletion.
 */
export function InlineDeleteAction({label,message,disabled=false,onDelete}:{
  label:string;message:string;disabled?:boolean;onDelete:()=>Promise<void>;
}){
  const [confirming,setConfirming]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const locked=useRef(false);
  const cancelRef=useRef<HTMLButtonElement>(null);
  const triggerRef=useRef<HTMLButtonElement>(null);
  const restoreFocus=useRef(false);
  const descriptionId=useId();

  useEffect(()=>{
    if(confirming)cancelRef.current?.focus();
    else if(restoreFocus.current){restoreFocus.current=false;triggerRef.current?.focus();}
  },[confirming]);
  useEffect(()=>{if(disabled)setConfirming(false);},[disabled]);

  function cancel(){
    restoreFocus.current=true;
    setConfirming(false);
  }
  async function confirm(){
    if(!confirming||disabled||locked.current)return;
    locked.current=true;
    setConfirming(false);
    setPending(true);
    setError('');
    try{await onDelete();}
    catch{setError('Could not complete deletion. Refresh and try again.');}
    finally{locked.current=false;setPending(false);}
  }

  return <div className="tf-inline-delete" onKeyDown={e=>{if(confirming&&e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}}}>
    {confirming?
      <div className="tf-inline-delete-confirm" role="group" aria-label={'Confirm '+label} aria-describedby={descriptionId}>
        <p id={descriptionId}>{message}</p>
        <div className="tf-inline-delete-buttons">
          <button ref={cancelRef} type="button" className="tf-secondary" onClick={cancel}>Cancel</button>
          <button type="button" className="tf-inline-delete-commit" disabled={disabled||pending} aria-label={'Confirm '+label} onClick={()=>void confirm()}>Delete permanently</button>
        </div>
      </div>:
      <button ref={triggerRef} type="button" className="tf-secondary tf-danger" aria-label={label} disabled={disabled||pending} onClick={()=>{setError('');setConfirming(true);}}><Trash2 size={15} aria-hidden="true"/>{pending?'Deleting…':'Delete'}</button>
    }
    {error&&<p role="alert" className="tf-inline-delete-error">{error}</p>}
  </div>;
}
