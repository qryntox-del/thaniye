import { Home, LayoutGrid, UsersRound, CircleUserRound } from 'lucide-react';
export function AppNavigation({path,onNavigate,onDashboard}: {path:string;onNavigate:(path:string)=>void;onDashboard:()=>void}) {
 const items=[{path:'/',label:'Home',Icon:Home},{path:'/services',label:'Services',Icon:LayoutGrid},{path:'/consultants',label:'Experts',Icon:UsersRound}];
 return <nav aria-label="Mobile navigation" className="th-app-nav">{items.map(({path:href,label,Icon})=><a key={href} href={href} aria-current={path===href?'page':undefined} onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();onNavigate(href)}}><Icon size={22}/><span>{label}</span></a>)}<button onClick={onDashboard}><CircleUserRound size={22}/><span>Dashboard</span></button></nav>;
}
