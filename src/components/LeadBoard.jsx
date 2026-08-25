import React,{useMemo,useState}from"react";
import{Mail,Building2,Search,ChevronRight,SlidersHorizontal,DollarSign,UserRound,Clock3}from"lucide-react";
import{api}from"../lib.js";
const stages=["new","contacted","qualified","proposal","won","lost"];
export default function LeadBoard({rows,setRows}){
 const[selected,setSelected]=useState(null),[note,setNote]=useState(""),[q,setQ]=useState(""),[stage,setStage]=useState("all");
 async function update(item,patch){const r=await api(`/api/admin/leads/${item.id}`,{method:"PUT",body:JSON.stringify({...item,...patch})});if(r.ok){const x=await r.json();setRows(v=>v.map(y=>y.id===x.id?x:y));setSelected(x)}}
 const filtered=useMemo(()=>rows.filter(x=>(stage==="all"||(x.status||"new")===stage)&&`${x.name||""} ${x.company||""} ${x.email||""} ${x.service||""}`.toLowerCase().includes(q.toLowerCase())),[rows,q,stage]);
 const total=rows.reduce((n,x)=>n+Number(x.estimatedValue||0),0);
 return <div className="lead-board-wrap">
  <div className="lead-pipeline-summary">
   <article><span>Pipeline</span><strong>{rows.length}</strong><small>all leads</small></article>
   <article><span>Estimated value</span><strong>${total.toLocaleString()}</strong><small>across pipeline</small></article>
   <article><span>Qualified+</span><strong>{rows.filter(x=>["qualified","proposal","won"].includes(x.status)).length}</strong><small>sales-ready</small></article>
  </div>
  <div className="data-toolbar premium-toolbar lead-toolbar">
   <div className="search-box"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search leads…"/></div>
   <div className="filter-tabs"><SlidersHorizontal/>{["all",...stages].map(x=><button className={stage===x?"active":""} onClick={()=>setStage(x)} key={x}>{x}</button>)}</div>
   <div className="collection-count"><b>{filtered.length}</b><span>records</span></div>
  </div>
  <div className="premium-data-table lead-table">
   <div className="premium-data-head lead-head"><span>Lead</span><span>Company</span><span>Service</span><span>Stage</span><span>Value</span><span>Received</span><span/></div>
   {filtered.map(x=><article className="premium-data-row lead-row" key={x.id} onClick={()=>setSelected(x)}>
    <div className="lead-person"><span className="lead-avatar">{String(x.name||x.company||"L").slice(0,1).toUpperCase()}</span><div><b>{x.name||"Unnamed lead"}</b><small>{x.email||"No email"}</small></div></div>
    <div className="lead-company"><Building2/><span>{x.company||"—"}</span></div>
    <span className="lead-service">{x.service||"Website inquiry"}</span>
    <span><b className={`lead-stage ${x.status||"new"}`}>{x.status||"new"}</b></span>
    <span className="lead-value"><DollarSign/>{Number(x.estimatedValue||0).toLocaleString()}</span>
    <span className="table-date"><Clock3/>{new Date(x.createdAt||Date.now()).toLocaleDateString()}</span>
    <button className="row-chevron"><ChevronRight/></button>
   </article>)}
   {!filtered.length&&<div className="table-empty"><UserRound/><h3>No matching leads.</h3><p>Adjust the filters to see more records.</p></div>}
  </div>
  {selected&&<aside className="drawer record-drawer"><button className="drawer-close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">LEAD RECORD</span><h2>{selected.company||selected.name}</h2><a href={`mailto:${selected.email}`}><Mail/>{selected.email}</a><p><Building2/>{selected.company||"No company"}</p><label><span>Pipeline stage</span><select value={selected.status||"new"} onChange={e=>update(selected,{status:e.target.value})}>{stages.map(x=><option key={x}>{x}</option>)}</select></label><label><span>Estimated value</span><input type="number" value={selected.estimatedValue||0} onChange={e=>setSelected({...selected,estimatedValue:+e.target.value})} onBlur={()=>update(selected,{estimatedValue:selected.estimatedValue})}/></label><div className="notes"><h3>Internal notes</h3>{(selected.notes||[]).map((n,i)=><article key={i}><p>{n.text}</p><small>{new Date(n.at).toLocaleString()}</small></article>)}<textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Add context…"/><button onClick={()=>{if(!note.trim())return;update(selected,{notes:[...(selected.notes||[]),{text:note.trim(),at:new Date().toISOString()}]});setNote("")}}>Add note</button></div></aside>}
 </div>
}