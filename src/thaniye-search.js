import './thaniye-search.css';
import { SERVICES_DATA } from './data/services';
import { createSearchEntries, searchEntries, QUICK_QUERIES, isAdminCommand } from './searchModel';

let entries = createSearchEntries(SERVICES_DATA);

if (new URLSearchParams(location.search).get('thaniye-admin') === '1') {
  import('./thaniye-firebase-admin.js').catch(() => {
    const container = document.getElementById('tf-admin') || document.getElementById('tf-admin-boot');
    if (container) {
      container.replaceChildren();
      const message = document.createElement('div');
      message.className = 'tf-boot-status';
      message.setAttribute('role', 'alert');
      message.textContent = 'Admin could not load. Please refresh the page and check Firebase configuration.';
      container.append(message);
    }
  });
} else {
  const root=document.createElement('div');
  root.id='thaniye-search-widget';
  root.innerHTML=`<dialog class="ts-dialog" aria-labelledby="ts-heading">
    <div class="ts-top">
      <div class="ts-head">
        <h2 id="ts-heading">Search Thaniye</h2>
        <button type="button" class="ts-close" aria-label="Close search" title="Close search">×</button>
      </div>
      <form class="ts-form" role="search">
        <label for="ts-query" class="ts-sr-only">Search services, consultants and pages</label>
        <div class="ts-field">
          <span class="ts-magnifier" aria-hidden="true"></span>
          <input id="ts-query" type="search" placeholder="What are you looking for?" autocomplete="off" spellcheck="false" maxlength="120" enterkeyhint="search">
          <button type="button" class="ts-clear" aria-label="Clear search" title="Clear search" hidden>×</button>
          <button type="submit" class="ts-submit" aria-label="Search" title="Search">↵</button>
        </div>
      </form>
    </div>
    <div class="ts-viewport">
      <p class="ts-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <div class="ts-results"></div>
    </div>
    <div class="ts-bottom"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
  </dialog>`;
  document.body.append(root);
  const dialog=root.querySelector('dialog');
  const input=root.querySelector('#ts-query');
  const results=root.querySelector('.ts-results');
  const viewport=root.querySelector('.ts-viewport');
  const status=root.querySelector('.ts-status');
  const clear=root.querySelector('.ts-clear');
  let previousFocus=null,navigated=false;

  function element(tag,className,text){
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!=null)el.textContent=text;
    return el;
  }
  function navigate(entry,event){
    navigated=true;
    dialog.close();
    if(entry.consultantId){
      event.preventDefault();
      window.dispatchEvent(new CustomEvent('thaniye:open-consultant-profile',{detail:entry.consultantId}));
      return;
    }
    requestAnimationFrame(()=>{
      const heading=document.getElementById(entry.anchor)?.querySelector('h2,h3,h1');
      if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
    });
  }
  function resultLink(entry,compact=false){
    const link=element('a',compact?'ts-page-link':'ts-result');
    link.href='#'+entry.anchor;
    if(!compact){
      const content=element('span','ts-result-content');
      content.append(element('strong','ts-result-title',entry.title));
      if(input.value.trim())content.append(element('span','ts-result-description',entry.description));
      link.append(content);
      if(input.value.trim()){
        const kind=entry.kind==='service'?'Service':entry.kind==='consultant'?'Consultant':'Page';
        link.append(element('span','ts-result-kind',kind));
      }
    }else link.append(element('span','',entry.title));
    const arrow=element('span','ts-arrow','↗');arrow.setAttribute('aria-hidden','true');link.append(arrow);
    link.addEventListener('click',event=>navigate(entry,event));
    return link;
  }
  function group(label,children,className){
    const section=element('section','ts-group');
    section.append(element('h3','ts-group-label',label));
    const body=element('div',className);
    children.forEach(child=>body.append(child));
    section.append(body);
    return section;
  }
  function render(){
    const query=input.value.trim();
    clear.hidden=!input.value;
    results.replaceChildren();
    viewport.scrollTop=0;
    if(!query){
      status.textContent='';
      const chips=QUICK_QUERIES.map(item=>{
        const button=element('button','ts-chip',item.label);button.type='button';
        button.addEventListener('click',()=>{input.value=item.query;render();input.focus();});
        return button;
      });
      const services=entries.filter(e=>e.kind==='service');
      const quickPages=['consultants','appointment','gallery','how-it-works','faqs','contact','about']
        .map(anchor=>entries.find(e=>e.kind==='page'&&e.anchor===anchor)).filter(Boolean);
      results.append(group('Try searching for',chips,'ts-chips'));
      results.append(group('Our services',services.map(e=>resultLink(e)),'ts-service-links'));
      results.append(group('Quick links',quickPages.map(e=>resultLink(e,true)),'ts-page-links'));
      return;
    }
    const matches=searchEntries(entries,query);
    status.textContent=matches.length?matches.length+(matches.length===1?' result':' results'):'No matching results';
    if(!matches.length){
      const empty=element('div','ts-empty');
      empty.append(element('p','','Try a shorter term or another keyword.'));
      const retry=element('button','ts-reset','Explore all services');retry.type='button';
      retry.addEventListener('click',()=>{input.value='';render();input.focus();});
      empty.append(retry);results.append(empty);return;
    }
    const list=element('div','ts-result-list');
    matches.forEach(entry=>list.append(resultLink(entry)));
    results.append(list);
  }
  function open(){
    if(dialog.open)return;
    previousFocus=document.activeElement;navigated=false;input.value='';render();
    dialog.showModal();input.focus();
  }
  function links(){return [...results.querySelectorAll('a[href]')];}
  function handleKeys(event){
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    const items=links();if(!items.length)return;
    const active=document.activeElement,index=items.indexOf(active);
    if(active!==input&&index===-1)return;
    event.preventDefault();
    if(active===input){items[event.key==='ArrowDown'?0:items.length-1].focus();return;}
    const target=index+(event.key==='ArrowDown'?1:-1);
    if(target<0||target>=items.length)input.focus();else items[target].focus();
  }
  window.addEventListener('thaniye:open-search',open);
  window.addEventListener('thaniye:directory-updated',event=>{
    entries=createSearchEntries(event.detail.services,event.detail.consultants);
    if(dialog.open){const restore=results.contains(document.activeElement);render();if(restore)input.focus();}
  });
  root.querySelector('.ts-close').addEventListener('click',()=>dialog.close());
  clear.addEventListener('click',()=>{input.value='';render();input.focus();});
  dialog.addEventListener('close',()=>{
    input.value='';results.replaceChildren();status.textContent='';
    if(!navigated&&previousFocus instanceof HTMLElement)previousFocus.focus();
  });
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  dialog.addEventListener('keydown',handleKeys);
  input.addEventListener('input',render);
  root.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    // Preserve the existing admin command, without displaying or storing it.
    if(isAdminCommand(input.value)){
      // Keep the search dialog in place until navigation. Closing it first
      // revealed the public homepage for a frame on slower devices.
      input.value='';input.disabled=true;clear.hidden=true;
      dialog.querySelector('.ts-submit').disabled=true;
      results.replaceChildren();
      status.textContent='Opening admin sign-in…';
      const target=new URL(location.href);
      target.hash='';target.searchParams.set('thaniye-admin','1');location.assign(target.href);return;
    }
    const first=links()[0];
    if(input.value.trim()&&first)first.click();else if(first)first.focus();
  });
}
