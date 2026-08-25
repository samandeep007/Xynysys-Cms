import React,{useEffect,useMemo,useState}from"react";
import{
 Search,Filter,ExternalLink,Archive,CheckSquare,GripVertical,BarChart3,Clock3,
 FolderKanban,Layers3,Newspaper,MessageSquareQuote,BriefcaseBusiness,MoreHorizontal,Download,Upload,Trash2
}from"lucide-react";
import{api,contentEndpoint,contentPaths,PUBLIC_SITE,statusLabels,token}from"../lib.js";

const icons={projects:FolderKanban,services:Layers3,insights:Newspaper,testimonials:MessageSquareQuote,jobs:BriefcaseBusiness};
function metaFor(tab,x){
 if(tab==="projects")return [x.client||x.industry||"Case study",x.year||x.slug||"Project"];
 if(tab==="services")return [x.category||"Service",x.slug||"Public service page"];
 if(tab==="insights")return [x.category||"Insight",x.author||x.slug||"Editorial"];
 if(tab==="testimonials")return [x.company||x.role||"Customer",x.quote||"Customer proof"];
 if(tab==="jobs")return [x.department||"Careers",x.location||x.type||"Public role"];
 return ["Content",x.slug||""];
}
export default function ContentManager({tab,onEdit,role}){
 const[rows,setRows]=useState([]),[q,setQ]=useState(""),[status,setStatus]=useState("all"),[selected,setSelected]=useState([]),[analytics,setAnalytics]=useState([]),[transferBusy,setTransferBusy]=useState(false);
 const endpoint=contentEndpoint(tab),Icon=icons[tab]||FolderKanban;
 const load=async()=>{const[r,a]=await Promise.all([api(`/api/admin/${endpoint}`),api("/api/admin/content-analytics")]);if(r.ok)setRows(await r.json());if(a.ok)setAnalytics(await a.json())};
 useEffect(()=>{load()},[tab]);
 const filtered=useMemo(()=>rows.filter(x=>(status==="all"||(x.status||(x.published===false?"draft":"published"))===status)&&`${x.title||x.name} ${x.slug||""} ${x.category||x.industry||""}`.toLowerCase().includes(q.toLowerCase())),[rows,q,status]);
 async function bulk(action){
  if(action==="delete"){
   if(role!=="Admin")return;
   if(!confirm(`Permanently delete ${selected.length} selected item${selected.length===1?"":"s"}? This cannot be undone.`))return;
  }
  const r=await api("/api/admin/content/bulk",{method:"POST",body:JSON.stringify({ids:selected,action})});
  if(!r.ok){const j=await r.json().catch(()=>({}));return alert(j.error||"Action failed")}
  setSelected([]);load()
 }
 async function removeItem(x){
  if(role!=="Admin")return;
  const label=x.title||x.name||"this item";
  if(!confirm(`Permanently delete “${label}”?\n\nThis removes it from the CMS and cannot be undone.`))return;
  const r=await api(`/api/admin/${endpoint}/${x.id}?permanent=true`,{method:"DELETE"});
  if(!r.ok){const j=await r.json().catch(()=>({}));return alert(j.error||"Delete failed")}
  setSelected(v=>v.filter(id=>id!==x.id));load()
 }

 async function exportData(format){const key=endpoint;const r=await api(`/api/admin/export/${key}?format=${format}`);if(!r.ok)return alert((await r.json()).error||"Export failed");const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`xynysys-${key}.${format}`;a.click();URL.revokeObjectURL(url)}
 async function importJson(file){if(!file)return;setTransferBusy(true);try{const text=await file.text(),parsed=JSON.parse(text),data=Array.isArray(parsed)?parsed:(parsed.data||[]);if(!Array.isArray(data))throw new Error("JSON must contain an array or a data array.");const mode=confirm("OK = MERGE with existing records. Cancel = REPLACE all records in this section.")?"merge":"replace";if(mode==="replace"&&!confirm(`Replace every ${tab} record? This cannot be undone from this screen.`))return;const r=await api(`/api/admin/import/${endpoint}`,{method:"POST",body:JSON.stringify({data,mode})}),j=await r.json();if(!r.ok)throw new Error(j.error||"Import failed");alert(`${j.imported} records imported (${j.mode}).`);load()}catch(e){alert(e.message)}finally{setTransferBusy(false)}}
 async function reorder(dragId,targetId){if(dragId===targetId)return;const copy=[...rows];const a=copy.findIndex(x=>x.id===dragId),b=copy.findIndex(x=>x.id===targetId);const[item]=copy.splice(a,1);copy.splice(b,0,item);setRows(copy);await api("/api/admin/content/reorder",{method:"POST",body:JSON.stringify({items:copy.map((x,i)=>({id:x.id,order:i+1}))})})}
 return <section className={`content-manager premium-table-content ${tab}`}>
  <div className="data-toolbar premium-toolbar">
   <div className="search-box"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={`Search ${tab}…`}/></div>
   <div className="filter-tabs"><Filter/>{["all","draft","review","scheduled","published","archived"].map(x=><button className={status===x?"active":""} onClick={()=>setStatus(x)} key={x}>{x}</button>)}</div>
   <div className="collection-count"><b>{filtered.length}</b><span>items</span></div>{role==="Admin"&&<div className="data-transfer-actions"><label className="secondary"><Upload/> {transferBusy?"Importing…":"Import JSON"}<input hidden type="file" accept="application/json,.json" onChange={e=>importJson(e.target.files?.[0])}/></label><button className="secondary" onClick={()=>exportData("json")}><Download/>JSON</button><button className="secondary" onClick={()=>exportData("csv")}><Download/>CSV</button></div>}
  </div>
  {["Admin","Editor"].includes(role)&&selected.length>0&&<div className="bulk-bar"><CheckSquare/><b>{selected.length} selected</b><button onClick={()=>bulk("publish")}>Publish</button><button onClick={()=>bulk("review")}>Send to review</button><button onClick={()=>bulk("draft")}>Move to draft</button><button onClick={()=>bulk("archive")}>Archive</button>{role==="Admin"&&<button className="danger-action" onClick={()=>bulk("delete")}><Trash2/><span>Delete</span></button>}</div>}
  <div className="premium-data-table">
   <div className="premium-data-head">
    <span className="select-col"/>
    <span>Content</span>
    <span>Type / Context</span>
    <span>Status</span>
    <span>Views</span>
    <span>Updated</span>
    <span/>
   </div>
   {filtered.map(x=>{
    const st=x.status||(x.published===false?"draft":"published"),views=analytics.find(a=>a.id===x.id)?.views||0,[meta,sub]=metaFor(tab,x);
    const title=x.title||x.name||"Untitled";
    return <article className="premium-data-row" draggable onDragStart={e=>e.dataTransfer.setData("text/plain",x.id)} onDragOver={e=>e.preventDefault()} onDrop={e=>reorder(e.dataTransfer.getData("text/plain"),x.id)} key={x.id}>
      {["Admin","Editor"].includes(role)?<label className="table-check"><input type="checkbox" checked={selected.includes(x.id)} onChange={e=>setSelected(v=>e.target.checked?[...v,x.id]:v.filter(id=>id!==x.id))}/></label>:<span/>}
      <button className="table-content-cell" onClick={()=>onEdit(x)}>
       <GripVertical/>
       <span className="table-thumb">{x.imageUrl?<img src={x.imageUrl} alt=""/>:<Icon/>}</span>
       <span className="table-title-wrap"><b>{title}</b><small>{tab==="testimonials"?`“${String(x.quote||sub||"").slice(0,70)}${String(x.quote||sub||"").length>70?"…":""}”`:sub}</small></span>
      </button>
      <div className="context-cell"><b>{meta}</b><small>{x.slug||x.category||x.company||x.location||"—"}</small></div>
      <span><b className={`status-badge ${st}`}>{statusLabels[st]||st}</b></span>
      <span className="table-stat"><BarChart3/>{views}</span>
      <span className="table-date"><Clock3/>{new Date(x.updatedAt||x.createdAt).toLocaleDateString()}</span>
      <div className="table-actions">
       {contentPaths[tab]&&x.slug&&<a target="_blank" rel="noreferrer" href={`${PUBLIC_SITE}${contentPaths[tab]}${x.slug}?preview=${encodeURIComponent(token())}`}><ExternalLink/></a>}
       <button title="Edit" onClick={()=>onEdit(x)}><MoreHorizontal/></button>{role==="Admin"&&<button className="delete-row-action" title={`Delete ${title}`} onClick={()=>removeItem(x)}><Trash2/></button>}
      </div>
    </article>
   })}
   {!filtered.length&&<div className="table-empty"><Archive/><h3>No matching {tab}.</h3><p>Change the status filter or create your first item.</p></div>}
  </div>
 </section>
}