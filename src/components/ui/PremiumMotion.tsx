import { useEffect } from 'react';
import './premium-motion.css';
export function PremiumMotion({path}: {path:string}) {
  useEffect(() => {
    const shell = document.querySelector('.odyssey-shell');
    if (!shell || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const main = shell.querySelector('main');
    main?.animate([{opacity:.78},{opacity:1}],{duration:240,easing:'ease-out'});
    const glow = document.createElement('div');
    glow.className = 'thaniye-cursor-glow';
    glow.setAttribute('aria-hidden','true');
    document.body.append(glow);
    let frame = 0;
    const move = (e: PointerEvent) => {
      if(e.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        glow.style.transform = `translate3d(${e.clientX - 90}px,${e.clientY - 90}px,0)`;
        glow.style.opacity = '1';
      });
    };
    const hide = () => {cancelAnimationFrame(frame); glow.style.opacity='0';};
    const ripples = new Set<HTMLElement>();
    const tap = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || e.button !== 0) return;
      const target = e.target.closest('button,a[href]');
      if (!target || target.matches(':disabled,[aria-disabled="true"]')) return;
      const dot = document.createElement('span');
      dot.className='thaniye-tap-light'; dot.setAttribute('aria-hidden','true');
      dot.style.left=`${e.clientX}px`; dot.style.top=`${e.clientY}px`;
      document.body.append(dot); ripples.add(dot);
      dot.addEventListener('animationend',()=>{dot.remove();ripples.delete(dot);},{once:true});
    };
    shell.addEventListener('pointermove',move as EventListener,{passive:true});
    shell.addEventListener('pointerleave',hide);
    shell.addEventListener('pointerdown',tap as EventListener,{passive:true});
    window.addEventListener('blur',hide);
    return ()=>{cancelAnimationFrame(frame);glow.remove();ripples.forEach(r=>r.remove());shell.removeEventListener('pointermove',move as EventListener);shell.removeEventListener('pointerleave',hide);shell.removeEventListener('pointerdown',tap as EventListener);window.removeEventListener('blur',hide);};
  },[path]);
  return null;
}
