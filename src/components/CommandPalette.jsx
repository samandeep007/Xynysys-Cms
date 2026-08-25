import React,{useEffect,useState}from"react";
import{Search,Plus,ArrowUpRight,FileText,Image,Inbox}from"lucide-react";
import{api}from"../lib.js";
export default function CommandPalette({open,onClose,onNavigate,onCreate}){
 const[q,setQ]=useState(""),[rows,setRows]=useState([]);
 useEffect(()=>{if(!open)return;const fn=e=>e.key==="Escape"&&onClose();window.addEventListener("keydown",fn);return()=>window.removeEventListener("keydown",fn)},[open]);
 useEffect(()=>{if(!open||q.trim().length<2){setRows([]);return}const id=setTimeout(async()=>{const r=await api(`/api/admin/search?q=${encodeURIComponent(q)}`);if(r.ok)setRows(await r.json())},180);return()=>clearTimeout(id)},[q,open]);
 if(!open)return null;
 const icon=x=>x.type==="media"?<Image/>:x.type==="lead"?<Inbox/>:<FileText/>;
 return <div className="cmd-backdrop" onMouseDown={onClose}><section className="cmd-palette" onMouseDown={e=>e.stopPropagation()}>
  <div className="cmd-search"><Search/><input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search content, leads, media…"/><kbd>ESC</kbd></div>
  {!q&&<><div className="cmd-label">QUICK ACTIONS</div><div className="cmd-actions">{["projects","insights","services","jobs"].map(x=><button key={x} onClick={()=>{onCreate(x);onClose()}}><Plus/><span>Create {x.slice(0,-1)}</span><ArrowUpRight/></button>)}</div></>}
  {q&&<div className="cmd-results">{rows.map(x=><button key={`${x.type}-${x.id}`} onClick={()=>{onNavigate(x);onClose()}}>{icon(x)}<span><b>{x.title}</b><small>{x.kind} · {x.subtitle||""}</small></span><ArrowUpRight/></button>)}{!rows.length&&<p>No matching records.</p>}</div>}
 </section></div>
}