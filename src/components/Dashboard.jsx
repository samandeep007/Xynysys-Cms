import React,{useEffect,useMemo,useState}from"react";
import{
  AlertTriangle,ArrowRight,BarChart3,BriefcaseBusiness,CalendarDays,ChevronDown,
  CircleHelp,FileText,FolderKanban,Image as ImageIcon,Inbox,Layers3,Plus,
  Upload,Users,CheckCircle2
}from"lucide-react";
import{api}from"../lib.js";

const kindLabel={featured:"Project",service:"Service",insight:"Insight",job:"Career",testimonial:"Testimonial"};
const colors={featured:"#5c89ff",service:"#55c99a",insight:"#e1aa56",job:"#9f7cff",testimonial:"#68a5ff"};
function delta(value=0){const state=value>0?"up":value<0?"down":"flat";return <span className={`trend ${state}`}>{value>0?"↑":value<0?"↓":"→"} {Math.abs(value)}% <em>vs last 7 days</em></span>}
function healthState(score){return score>=85?{label:"Excellent",cls:"good"}:score>=60?{label:"Needs attention",cls:"warn"}:{label:"Critical",cls:"bad"}}
function weekRange(){
 const now=new Date(),day=(now.getDay()+6)%7,start=new Date(now);start.setDate(now.getDate()-day);const end=new Date(start);end.setDate(start.getDate()+6);
 const fmt=d=>d.toLocaleDateString(undefined,{month:"short",day:"numeric"});
 return `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`;
}
const CHART={w:700,h:190,padX:10,padY:10};
function chartPoints(points){
 if(!points.length)return[];
 const {w,h,padX,padY}=CHART,max=Math.max(1,...points.map(x=>Number(x.count)||0));
 return points.map((x,i)=>({
  ...x,
  x:padX+i*(w-padX*2)/Math.max(1,points.length-1),
  y:h-padY-((Number(x.count)||0)/max)*(h-padY*2)
 }));
}
function pathFor(points){
 const coords=chartPoints(points);
 if(!coords.length)return"";
 if(coords.length===1)return`M${coords[0].x},${coords[0].y} L${CHART.w-CHART.padX},${coords[0].y}`;
 return coords.map((p,i)=>`${i?"L":"M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" " );
}
export default function Dashboard({d:onLoad,onOpen,onNavigate,onCreate}){
 const[data,setData]=useState(onLoad),[range,setRange]=useState(onLoad?.range||"week"),[metric,setMetric]=useState(onLoad?.metric||"pageviews"),[rangeOpen,setRangeOpen]=useState(false),[metricOpen,setMetricOpen]=useState(false),[createOpen,setCreateOpen]=useState(false),[loading,setLoading]=useState(false),[hoveredPoint,setHoveredPoint]=useState(null);
 useEffect(()=>setData(onLoad),[onLoad]);
 useEffect(()=>{const id=setInterval(()=>refresh(range,metric),10000);const vis=()=>{if(document.visibilityState==="visible")refresh(range,metric)};document.addEventListener("visibilitychange",vis);return()=>{clearInterval(id);document.removeEventListener("visibilitychange",vis)}},[range,metric]);
 async function refresh(nextRange=range,nextMetric=metric){
   setLoading(true);
   const r=await api(`/api/admin/dashboard?range=${encodeURIComponent(nextRange)}&metric=${encodeURIComponent(nextMetric)}`);
   if(r.ok)setData(await r.json());
   setLoading(false);
 }
 function chooseRange(v){setRange(v);setRangeOpen(false);refresh(v,metric)}
 function chooseMetric(v){setMetric(v);setMetricOpen(false);refresh(range,v)}
 const d=data||onLoad||{},views=d.chart?.series||[],totalViews=d.chart?.total||0,line=useMemo(()=>pathFor(views),[views]);
 const recent=(d.recent?.content||[]).slice(0,4),scheduled=(d.recent?.scheduled||[]).slice(0,4),media=(d.recent?.media||[]).slice(0,4);
 const attention=(d.healthIssues||[]).slice(0,3);
 return <div className={`overview-reference ${loading?"is-loading":""}`}>
  <header className="overview-hero">
   <div><h1>Good afternoon, {d.adminName||"Administrator"} <span>👋</span></h1><p>Here's what's happening with your content and website.</p></div>
   <div className="overview-actions">
    <div className="overview-dropdown"><button onClick={()=>setRangeOpen(v=>!v)}><CalendarDays/>{d.rangeLabel||weekRange()}<ChevronDown/></button>{rangeOpen&&<div><button className={range==="week"?"active":""} onClick={()=>chooseRange("week")}>This week</button><button className={range==="7"?"active":""} onClick={()=>chooseRange("7")}>Last 7 days</button><button className={range==="30"?"active":""} onClick={()=>chooseRange("30")}>Last 30 days</button></div>}</div>
    <div className="overview-dropdown create"><button className="create-new" onClick={()=>setCreateOpen(v=>!v)}><Plus/>Create new<ChevronDown/></button>{createOpen&&<div><button onClick={()=>onCreate("projects")}>New project</button><button onClick={()=>onCreate("insights")}>Write insight</button><button onClick={()=>onCreate("services")}>Add service</button></div>}</div>
   </div>
  </header>

  <section className="overview-metrics">
   <article><header><span>Content Health <CircleHelp/></span><i className="metric-icon purple"><FileText/></i></header><div className="health-value"><strong>{d.contentHealth}</strong><em>/100</em></div>{(()=>{const hs=healthState(d.contentHealth);return <><p className={`health-label ${hs.cls}`}><i/> {hs.label}</p><div className={`health-progress ${hs.cls}`}><i style={{width:`${d.contentHealth}%`}}/></div></>})()}</article>
   <article><header><span>Total Leads <CircleHelp/></span><i className="metric-icon violet"><Users/></i></header><strong>{d.counts.totalLeads??d.counts.newLeads??0}</strong>{delta(d.deltas?.leads)}</article>
   <article><header><span>Applications <CircleHelp/></span><i className="metric-icon green"><FileText/></i></header><strong>{d.counts.applications||0}</strong>{delta(d.deltas?.applications)}</article>
   <article><header><span>Bookings <CircleHelp/></span><i className="metric-icon blue"><CalendarDays/></i></header><strong>{d.counts.activeBookings||0}</strong>{delta(d.deltas?.bookings)}</article>
   <article><header><span>Published Items <CircleHelp/></span><i className="metric-icon gold"><BriefcaseBusiness/></i></header><strong>{d.counts.publishedItems||0}</strong><small>Across all content</small></article>
  </section>

  <section className="overview-main-grid">
   <article className="overview-card activity-graph">
    <header><h2>Website Activity <CircleHelp/></h2><div className="chart-metric-filter"><button onClick={()=>setMetricOpen(v=>!v)}>{d.chart?.label||"Page Views"} <ChevronDown/></button>{metricOpen&&<div>{[["pageviews","Page Views"],["leads","Leads"],["applications","Applications"],["bookings","Bookings"]].map(([key,label])=><button key={key} className={metric===key?"active":""} onClick={()=>chooseMetric(key)}>{label}</button>)}</div>}</div></header>
    <div className="activity-total"><strong>{totalViews.toLocaleString()}</strong><span>Total {(d.chart?.label||"Page Views").toLowerCase()}<br/>{delta(d.chart?.delta||0)}</span></div>
    <div className="line-chart">
     <svg viewBox="0 0 700 190" preserveAspectRatio="none">
      <defs><linearGradient id="areaPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#836dff" stopOpacity=".28"/><stop offset="1" stopColor="#836dff" stopOpacity=".02"/></linearGradient></defs>
      {[0,1,2,3].map(i=><line key={i} x1="0" x2="700" y1={20+i*48} y2={20+i*48} className="grid-line"/>)}
      {line&&<><path d={`${line} L690,180 L10,180 Z`} fill="url(#areaPurple)"/><path d={line} className="chart-line"/>{chartPoints(views).map(p=>{const label=`${new Date(p.date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"})} · ${(Number(p.count)||0).toLocaleString()} ${d.chart?.label||"Page Views"}`;return <g key={p.date}><circle cx={p.x} cy={p.y} r="11" className="chart-hit" tabIndex="0" aria-label={label} onMouseEnter={()=>setHoveredPoint({x:p.x,y:p.y,label})} onMouseLeave={()=>setHoveredPoint(null)} onFocus={()=>setHoveredPoint({x:p.x,y:p.y,label})} onBlur={()=>setHoveredPoint(null)}/><circle cx={p.x} cy={p.y} r="4" className="chart-dot" pointerEvents="none"/><title>{label}</title></g>})}</>}
     </svg>
     {hoveredPoint&&<div className="chart-tooltip" style={{left:`${(hoveredPoint.x/CHART.w)*100}%`,top:`${6+(hoveredPoint.y/CHART.h)*170}px`}}>{hoveredPoint.label}</div>}
     <div className="chart-labels">{views.map(x=><span key={x.date}>{new Date(x.date+"T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"})}</span>)}</div>
    </div>
   </article>

   <article className="overview-card attention-panel">
    <header><h2>Needs Your Attention</h2></header>
    <div className="attention-list">
     {attention.map((x,i)=><button key={x.id} onClick={()=>onOpen(x)}><span className={`attention-icon a${i}`}><AlertTriangle/></span><div><b>{x.issues.length} {x.issues[0]?.toLowerCase()}</b><small>{x.title}</small></div><ArrowRight/></button>)}
     {!attention.length&&<div className="overview-all-clear"><CheckCircle2/><b>Everything is ready</b><span>No editorial issues detected.</span></div>}
    </div>
    <button className="view-all" onClick={()=>onNavigate?.("projects")}>View all alerts</button>
   </article>
  </section>

  <section className="overview-lower-grid">
   <article className="overview-card recent-content"><header><h2>Recent Content <CircleHelp/></h2><button onClick={()=>onNavigate?.("projects")}>View all</button></header><div>{recent.map(x=><button key={x.id} onClick={()=>onOpen(x)}><span className="recent-thumb">{x.imageUrl?<img src={x.imageUrl} alt=""/>:<FolderKanban/>}</span><span><b>{x.title||x.name}</b><small>{kindLabel[x.kind]||x.kind} <i>•</i> <em className={x.status||"published"}>{x.status||"published"}</em></small></span><time>{new Date(x.updatedAt||x.createdAt).toLocaleDateString()}</time></button>)}</div></article>
   <article className="overview-card upcoming"><header><h2>Upcoming Scheduled <CircleHelp/></h2><button onClick={()=>onNavigate?.("insights")}>View all</button></header><div>{scheduled.map(x=><button key={x.id} onClick={()=>onOpen(x)}><span className="date-tile"><b>{new Date(x.publishAt).toLocaleDateString(undefined,{month:"short"}).toUpperCase()}</b><strong>{new Date(x.publishAt).getDate()}</strong></span><span><b>{x.title||x.name}</b><small>{kindLabel[x.kind]||x.kind} · {new Date(x.publishAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small></span><em>Scheduled</em></button>)}{!scheduled.length&&<div className="overview-mini-empty">No scheduled content.</div>}</div></article>
   <article className="overview-card recent-media"><header><h2>Recent Media Uploads <CircleHelp/></h2><button onClick={()=>onNavigate?.("media")}>View library</button></header><div className="media-mini-grid">{media.map(x=><article key={x.id}><div>{x.url?<img src={x.url} alt={x.altText||""}/>:<ImageIcon/>}</div><b>{x.originalName||x.publicId}</b><small>{x.width||"?"}×{x.height||"?"}</small></article>)}</div><button className="more-media" onClick={()=>onNavigate?.("media")}>+{Math.max(0,(d.recent?.media||[]).length-4)} more files uploaded</button></article>
  </section>

  <section className="overview-card quick-actions"><h2>Quick Actions</h2><div>
   <button onClick={()=>onCreate("projects")}><FolderKanban/>New Project</button>
   <button onClick={()=>onCreate("insights")}><FileText/>Write Insight</button>
   <button onClick={()=>onCreate("services")}><Layers3/>Add Service</button>
   <button onClick={()=>onNavigate?.("media")}><Upload/>Upload Media</button>
   <button onClick={()=>onNavigate?.("leads")}><Users/>View Leads</button>
   <button onClick={()=>onNavigate?.("bookings")}><CalendarDays/>View Bookings</button>
  </div></section>
 </div>
}