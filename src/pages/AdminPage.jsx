import React,{useEffect,useState}from"react";
import{LayoutDashboard,FolderKanban,Layers3,Newspaper,MessageSquareQuote,BriefcaseBusiness,Image,Tags,Inbox,Settings2,Activity,Search,Menu,ExternalLink,LogOut,PanelLeftClose,Globe2,CalendarClock,Save,FileText,BarChart3,Users,Download,Upload,Send,Video,Phone,MapPin,RefreshCw,Eye,Mail,Building2}from"lucide-react";
import{api,contentTabs,contentEndpoint}from"../lib.js";
import CommandPalette from"../components/CommandPalette.jsx";
import Dashboard from"../components/Dashboard.jsx";
import ContentManager from"../components/ContentManager.jsx";
import EditorWorkspace from"../components/EditorWorkspace.jsx";
import MediaLibrary from"../components/MediaLibrary.jsx";
import LeadBoard from"../components/LeadBoard.jsx";
import Taxonomy from"../components/Taxonomy.jsx";
import Employees from"../components/Employees.jsx";
import WebsiteContent from"../components/WebsiteContent.jsx";

const nav=[
 ["dashboard","Overview",LayoutDashboard,"Command"],
 ["projects","Projects",FolderKanban,"Website"],
 ["services","Services",Layers3,"Website"],
 ["insights","Insights",Newspaper,"Website"],
 ["testimonials","Testimonials",MessageSquareQuote,"Website"],
 ["jobs","Public Careers",BriefcaseBusiness,"Website"],
 ["leads","Leads",Inbox,"Business"],
 ["bookings","Bookings",CalendarClock,"Business"],
 ["applications","Applications",FileText,"Business"],
 ["media","Media Library",Image,"Content System"],
 ["taxonomy","Taxonomy",Tags,"Content System"],
 ["site","Website Settings",Settings2,"Operations"],
 ["website-content","Website Content",FileText,"Operations"],
 ["analytics","Analytics",BarChart3,"Operations"],
 ["employees","Employees",Users,"Access"],
 ["audit","Activity Log",Activity,"Governance"]
];
const roleTabs={
 Admin:new Set(nav.map(x=>x[0])),
 Editor:new Set(["dashboard","projects","services","insights","testimonials","jobs","media","taxonomy","website-content","analytics"]),
 Viewer:new Set(["dashboard","projects","services","insights","testimonials","jobs","media","taxonomy","website-content","analytics"])
};
const canWrite=role=>role==="Admin"||role==="Editor";

export default function AdminPage(){
 const[token,setToken]=useState(localStorage.getItem("xynysys_admin")),[me,setMe]=useState(null),[tab,setTab]=useState("dashboard"),[mobile,setMobile]=useState(false),[compact,setCompact]=useState(false),[command,setCommand]=useState(false),[editor,setEditor]=useState(null),[picker,setPicker]=useState(null),[dashboard,setDashboard]=useState(null),[leads,setLeads]=useState([]),[bookings,setBookings]=useState([]),[applications,setApplications]=useState([]),[analytics,setAnalytics]=useState([]),[auditRows,setAuditRows]=useState([]),[site,setSite]=useState(null),[msg,setMsg]=useState("");
 const visibleNav=nav.filter(x=>roleTabs[me?.role]?.has(x[0])??x[0]==="dashboard");
 useEffect(()=>{if(me?.role&&!roleTabs[me.role]?.has(tab)){setTab("dashboard");setEditor(null)}},[me?.role,tab]);
 useEffect(()=>{const fn=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setCommand(true)}};window.addEventListener("keydown",fn);return()=>window.removeEventListener("keydown",fn)},[]);
 useEffect(()=>{if(token){load(tab);api("/api/admin/me").then(async r=>{if(r.ok)setMe(await r.json())})}},[token,tab]);

 async function login(e){e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),j=await r.json();if(r.ok){localStorage.setItem("xynysys_admin",j.token);setMe(j.user);setToken(j.token)}else setMsg(j.error||"Login failed")}
 async function load(t){
  if(t==="dashboard"){const r=await api("/api/admin/dashboard");if(r.ok)setDashboard(await r.json())}
  if(t==="leads"){const r=await api("/api/admin/leads");if(r.ok)setLeads(await r.json())}
  if(t==="bookings"){const r=await api("/api/admin/bookings");if(r.ok)setBookings(await r.json())}
  if(t==="applications"){const r=await api("/api/admin/applications");if(r.ok)setApplications(await r.json())}
  if(t==="analytics"){const r=await api("/api/admin/content-analytics");if(r.ok)setAnalytics(await r.json())}
  if(t==="audit"){const r=await api("/api/admin/audit");if(r.ok)setAuditRows(await r.json())}
  if(t==="site"){const r=await api("/api/admin/site-settings");if(r.ok)setSite(await r.json())}
 }
 function go(id){setTab(id);setMobile(false);setEditor(null)}
 function create(t=tab){go(t);setEditor({status:"draft",order:999})}
 function navigateResult(x){if(x.type==="lead"){go("leads");return}if(x.type==="media"){go("media");return}const map={featured:"projects",service:"services",insight:"insights",testimonial:"testimonials",job:"jobs"};go(map[x.kind]||"dashboard");setTimeout(async()=>{const ep=contentEndpoint(map[x.kind]);const r=await api(`/api/admin/${ep}`);if(r.ok){const row=(await r.json()).find(y=>y.id===x.id);if(row)setEditor(row)}},50)}
 function openIssue(x){const map={featured:"projects",service:"services",insight:"insights",testimonial:"testimonials",job:"jobs"};const t=map[x.kind];if(t){go(t);setTimeout(async()=>{const r=await api(`/api/admin/${contentEndpoint(t)}`);if(r.ok){const row=(await r.json()).find(y=>y.id===x.id);if(row)setEditor(row)}},50)}}
 function logout(){localStorage.removeItem("xynysys_admin");setMe(null);setToken(null)}
 if(!token)return <main className="login-v6">
  <section className="login-v6-brand">
    <div className="login-v6-grid"/>
    <div className="login-v6-orbit"/>
    <img className="login-v6-logo" src="/assets/xynysys-navbar-horizontal.png" alt="Xynysys Corporation"/>
    <div className="login-v6-copy">
      <span>XYNYSYS / CONTENT OPERATIONS</span>
      <h1>Operate the public experience.</h1>
      <p>A private publishing control plane for Xynysys website content, media, SEO, careers and inbound business operations.</p>
      <div className="login-v6-signals"><b><i/>Private workspace</b><b><i/>MongoDB backed</b><b><i/>Cloudinary media</b></div>
    </div>
    <small className="login-v6-foot">XYNYSYS CORPORATION · INTERNAL SYSTEM</small>
  </section>
  <section className="login-v6-access">
    <form onSubmit={login}>
      <img src="/assets/xynysys-navbar-horizontal.png" className="login-v6-wordmark" alt="Xynysys"/>
      <span className="eyebrow">AUTHORIZED PERSONNEL</span>
      <h2>Enter Content Operations.</h2>
      <p>Use your authorized Xynysys CMS credentials.</p>
      <label><span>Work email</span><input name="email" type="email" required autoComplete="username" placeholder="name@xynysys.com"/></label>
      <label><span>Password</span><input name="password" type="password" required autoComplete="current-password" placeholder="••••••••••••"/></label>
      {msg&&<div className="login-error">{msg}</div>}
      <button className="primary">Enter workspace <span>↗</span></button>
      <small>AUTHORIZED ACCESS ONLY · ACTIVITY IS AUDITED</small>
    </form>
  </section>
 </main>;

 const allowedNav=visibleNav;
 let lastGroup="";
 return <div className={`shell-v4 ${compact?"compact":""} ${mobile?"mobile-open":""}`}><aside className="rail-v4"><div className="rail-brand"><img src="/assets/xynysys-navbar-horizontal.png" alt="Xynysys"/><button onClick={()=>setCompact(v=>!v)}><PanelLeftClose/></button></div><div className="rail-product"><span>CONTENT OPERATIONS</span><b>Website CMS</b></div><nav>{allowedNav.map(([id,label,I,group])=>{const groupHeader=group!==lastGroup;lastGroup=group;return <React.Fragment key={id}>{groupHeader&&<span className="nav-group">{group}</span>}<button className={tab===id?"active":""} onClick={()=>go(id)}><I/><b>{label}</b></button></React.Fragment>})}</nav><footer><div className="rail-user-card"><span>{me?.name?.split(" ").map(x=>x[0]).slice(0,2).join("")||"XA"}</span><div><b>{me?.name||"Administrator"}</b><small>{me?.role||"Admin"}</small></div></div><a href={import.meta.env.VITE_PUBLIC_SITE_URL||"https://xynysys.com"} target="_blank"><Globe2/><b>Open website</b><ExternalLink/></a><button onClick={logout}><LogOut/><b>Sign out</b></button></footer></aside><button className="mobile-scrim" onClick={()=>setMobile(false)}/><main className="workspace-v4"><header className="topbar-v4"><button className="menu-btn" onClick={()=>setMobile(true)}><Menu/></button><div className="top-context"><span>XYNYSYS</span><i>/</i><b>{nav.find(x=>x[0]===tab)?.[1]}</b></div><button className="global-search" onClick={()=>setCommand(true)}><Search/><span>Search content, media, leads…</span><kbd>⌘ K</kbd></button><div className="top-health"><i/>Systems operational</div></header><section className={`stage-v4 ${editor?"editor-stage-v4":""}`}>
 {editor
   ? <EditorWorkspace role={me?.role} tab={tab} initial={editor} onClose={()=>setEditor(null)} onSaved={x=>setEditor(x)} onMedia={cb=>setPicker(()=>cb)}/>
   : <>
      {tab!=="dashboard"&&<header className="page-head-v4"><div><span className="eyebrow">{nav.find(x=>x[0]===tab)?.[3]?.toUpperCase()} / {nav.find(x=>x[0]===tab)?.[1]?.toUpperCase()}</span><h1>{nav.find(x=>x[0]===tab)?.[1]}</h1><p>{descriptions[tab]}</p></div>{contentTabs.includes(tab)&&["Admin","Editor"].includes(me?.role)&&<button className="primary" onClick={()=>create(tab)}>+ New {tab.slice(0,-1)}</button>}</header>}
      {tab==="dashboard"&&dashboard&&<Dashboard d={dashboard} onOpen={openIssue} onNavigate={go} onCreate={create}/>}
      {contentTabs.includes(tab)&&<ContentManager role={me?.role} tab={tab} onEdit={setEditor}/>}
      {tab==="leads"&&<LeadBoard rows={leads} setRows={setLeads}/>}
      {tab==="bookings"&&<BookingManager rows={bookings} setRows={setBookings} role={me?.role}/>}
      {tab==="applications"&&<ApplicationsManager rows={applications} setRows={setApplications}/>}
      {tab==="analytics"&&<RecordsPage title="Content analytics" rows={analytics} columns={[["title","Content"],["kind","Type"],["views","Views"],["status","Status"]]}/>}
      {tab==="media"&&<MediaLibrary/>}
      {tab==="taxonomy"&&<Taxonomy/>}
      {tab==="employees"&&me?.role==="Admin"&&<Employees me={me}/>} {tab==="audit"&&<ActivityPage rows={auditRows}/>}
      {tab==="site"&&site&&<SiteSettings value={site} setValue={setSite}/>} {tab==="website-content"&&<WebsiteContent/>}
    </>
 }
 {picker&&<div className="modal media-picker-modal"><div className="modal-card"><button className="modal-close" onClick={()=>setPicker(null)}>×</button><MediaLibrary picker onPick={asset=>{picker(asset);setPicker(null)}}/></div></div>}
</section></main>{me?.role!=="Viewer"&&<CommandPalette open={command} onClose={()=>setCommand(false)} onNavigate={navigateResult} onCreate={create}/>}</div>
}
const descriptions={dashboard:"Website publishing health, traffic and operational attention in one place.",leads:"Qualify public website enquiries without duplicating internal work management.",bookings:"Review discovery-call bookings generated by the public website.",applications:"Review applications submitted through public careers.",analytics:"Understand which public content is receiving attention.",projects:"Curate Xynysys case studies and outcomes.",services:"Maintain public service positioning and detail pages.",insights:"Publish engineering thinking with editorial control.",testimonials:"Manage customer proof and public social validation.",jobs:"Publish public careers content only; internal hiring workflows remain in Xynysys Workspace.",media:"Cloudinary-backed reusable website assets.",taxonomy:"Shared categories, industries, technologies, authors and tags.",site:"Global public-site behavior and integration settings.","website-content":"Manage public website hero copy, sections, navigation labels, CTAs and footer links.",employees:"Create, deactivate and assign one of three CMS access roles.",audit:"CMS publishing and administrative activity."};
function BookingManager({rows,setRows,role}){
 const[selected,setSelected]=useState(null),[busy,setBusy]=useState(false);
 const meetingLabel=x=>({online:"Online",phone:"Phone call","in-person":"In person"}[x]||x||"Online");
 const meetingIcon=x=>x==="phone"?<Phone/>:x==="in-person"?<MapPin/>:<Video/>;
 async function reload(){const r=await api("/api/admin/bookings");if(r.ok){const j=await r.json();setRows(j);if(selected)setSelected(j.find(x=>x.id===selected.id)||null)}}
 async function save(sendConfirmation=false){if(!selected)return;setBusy(true);const r=await api(`/api/admin/bookings/${selected.id}`,{method:"PUT",body:JSON.stringify({status:selected.status,meetingType:selected.meetingType||"online",meetingLink:selected.meetingLink||"",location:selected.location||"",start:selected.start,sendConfirmation})}),j=await r.json();setBusy(false);if(!r.ok)return alert(j.error||"Unable to update booking");setSelected(j);reload();if(sendConfirmation)alert(j.emailResult?.ok?"Booking updated and confirmation email sent.":`Booking updated, but email failed: ${j.emailResult?.error||"unknown error"}`)}
 async function sendOnly(){if(!selected)return;setBusy(true);const r=await api(`/api/admin/bookings/${selected.id}/send-confirmation`,{method:"POST"}),j=await r.json();setBusy(false);alert(r.ok?"Confirmation email sent.":j.error||"Email failed")}
 async function exportData(format){const r=await api(`/api/admin/export/bookings?format=${format}`);if(!r.ok)return;const b=await r.blob(),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=`xynysys-bookings.${format}`;a.click();URL.revokeObjectURL(u)}
 async function importJson(file){if(!file)return;try{const parsed=JSON.parse(await file.text()),bookings=Array.isArray(parsed)?parsed:(parsed.bookings||parsed.data||[]);const mode=confirm("OK = MERGE. Cancel = REPLACE all bookings.")?"merge":"replace";if(mode==="replace"&&!confirm("Replace all bookings?"))return;const r=await api("/api/admin/import/booking",{method:"POST",body:JSON.stringify({data:{bookings},mode})}),j=await r.json();if(!r.ok)throw new Error(j.error);alert(`${j.imported} booking records imported.`);reload()}catch(e){alert(e.message)}}
 return <section className="records-table-page booking-manager"><div className="records-summary"><div><span>DISCOVERY CALL OPERATIONS</span><h2>Bookings</h2><p>{rows.length} booking records · phone numbers, status, meeting details and customer actions.</p></div>{role==="Admin"&&<div className="data-transfer-actions"><label className="secondary"><Upload/>Import JSON<input hidden type="file" accept="application/json,.json" onChange={e=>importJson(e.target.files?.[0])}/></label><button className="secondary" onClick={()=>exportData("json")}><Download/>JSON</button><button className="secondary" onClick={()=>exportData("csv")}><Download/>CSV</button></div>}</div>
 <div className="premium-data-table booking-table">
  <div className="premium-data-head booking-data-head"><span>#</span><span>Customer</span><span>Email</span><span>Phone</span><span>Meeting type</span><span>Date &amp; time</span><span>Status</span><span>Actions</span></div>
  {rows.map((row,i)=><article className="premium-data-row booking-data-row" key={row.id} onClick={()=>setSelected(row)}>
   <span className="booking-index">{i+1}</span>
   <div className="booking-person"><span className="record-monogram">{String(row.name||"B")[0].toUpperCase()}</span><span><b>{row.name||"—"}</b>{row.company&&<small><Building2/>{row.company}</small>}</span></div>
   <div className="booking-contact"><Mail/><span>{row.email||"—"}</span></div>
   <div className="booking-contact"><Phone/><span>{row.phone||"—"}</span></div>
   <div className="booking-meeting-type">{meetingIcon(row.meetingType)}<span>{meetingLabel(row.meetingType)}</span></div>
   <div className="booking-datetime"><b>{row.start?new Date(row.start).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"—"}</b><small>{row.start?new Date(row.start).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):""}</small></div>
   <div><b className={`status-badge ${row.status}`}>{row.status||"pending"}</b></div>
   <div className="booking-actions"><button title="View booking" aria-label="View booking" onClick={e=>{e.stopPropagation();setSelected(row)}}><Eye/></button></div>
  </article>)}
  {!rows.length&&<div className="table-empty"><CalendarClock/><h3>No bookings yet.</h3><p>Discovery-call bookings will appear here automatically.</p></div>}
 </div>
 {selected&&<div className="drawer booking-drawer"><button className="drawer-close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">BOOKING / {selected.id}</span><h2>{selected.name}</h2><p className="booking-drawer-contact"><Mail/>{selected.email}<span>·</span><Phone/>{selected.phone||"No phone"}</p><div className="field-grid"><label><span>Status</span><select value={selected.status||"confirmed"} onChange={e=>setSelected({...selected,status:e.target.value})}>{["pending","confirmed","completed","cancelled","no-show"].map(x=><option key={x}>{x}</option>)}</select></label><label><span>Meeting type</span><select value={selected.meetingType||"online"} onChange={e=>setSelected({...selected,meetingType:e.target.value})}><option value="online">Online</option><option value="phone">Phone</option><option value="in-person">In person</option></select></label><label><span>Date &amp; time</span><input type="datetime-local" value={selected.start?new Date(selected.start).toISOString().slice(0,16):""} onChange={e=>setSelected({...selected,start:new Date(e.target.value).toISOString()})}/></label><label><span>Phone</span><input value={selected.phone||""} readOnly/></label></div>{selected.meetingType==="online"&&<label><span>Meeting link</span><input placeholder="https://meet.google.com/..." value={selected.meetingLink||""} onChange={e=>setSelected({...selected,meetingLink:e.target.value})}/></label>}{selected.meetingType==="in-person"&&<label><span>Location</span><input value={selected.location||""} onChange={e=>setSelected({...selected,location:e.target.value})}/></label>}<label><span>Customer notes</span><textarea value={selected.notes||""} readOnly/></label><div className="inspector-actions booking-action-stack"><button className="primary" disabled={busy} onClick={()=>save(false)}><Save/>{busy?"Saving…":"Save only"}</button><button className="primary" disabled={busy} onClick={()=>save(true)}><Send/>Save + email customer</button><button className="secondary" disabled={busy} onClick={sendOnly}><Send/>Resend confirmation</button></div><small className="booking-email-note">Customer emails include the Xynysys logo, booking details, meeting information and a secure Manage / Reschedule / Cancel link.</small></div>}
 </section>
}
function ApplicationsManager({rows,setRows}){
 const[selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[internalNote,setInternalNote]=useState("");
 const statuses=["new","reviewing","assessment","interview","shortlisted","rejected","hired","withdrawn"];
 const statusLabel=x=>({new:"New",reviewing:"Under review",assessment:"Assessment",interview:"Interview",shortlisted:"Shortlisted",rejected:"Rejected",hired:"Selected",withdrawn:"Withdrawn"}[x]||x||"New");
 async function reload(){const r=await api("/api/admin/applications");if(r.ok){const j=await r.json();setRows(j);if(selected)setSelected(j.find(x=>x.id===selected.id)||null)}}
 async function open(row){const r=await api(`/api/admin/applications/${row.id}`);setSelected(r.ok?await r.json():row);setInternalNote("")}
 async function save(){if(!selected)return;setBusy(true);try{const r=await api(`/api/admin/applications/${selected.id}`,{method:"PUT",body:JSON.stringify({status:selected.status,assessmentLink:selected.assessmentLink||"",meetingLink:selected.meetingLink||"",updateMessage:selected.updateMessage||"",internalNote})}),j=await r.json();if(!r.ok&&r.status!==207)throw new Error(j.error||"Unable to update application");setSelected(j);setInternalNote("");await reload();alert(j.emailResult?.ok?"Application updated and applicant email sent.":`Application updated, but the applicant email failed: ${j.emailResult?.error||"Unknown email error"}`)}catch(e){alert(e.message)}finally{setBusy(false)}}
 async function resend(){if(!selected)return;setBusy(true);try{const r=await api(`/api/admin/applications/${selected.id}/send-update`,{method:"POST"}),j=await r.json();alert(r.ok?"Applicant update email sent.":j.error||"Unable to send email")}finally{setBusy(false)}}
 const safeLink=v=>{try{const u=new URL(String(v||""));return ["http:","https:"].includes(u.protocol)?u.toString():""}catch{return""}};
 async function downloadResume(row=selected){
  // React passes the click event to bare event handlers. Never treat that event as the application row.
  const application=row?.currentTarget||row?.target?selected:row;
  if(!application?.hasResume&&!application?.resumeName)return alert("No résumé is attached to this application.");
  setBusy(true);
  try{
   const r=await api(`/api/admin/applications/${encodeURIComponent(application.id)}/resume`,{method:"GET",headers:{Accept:"application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/octet-stream"}});
   if(!r.ok){let message=`Unable to download résumé (${r.status})`;try{const j=await r.json();message=j.error||j.detail||message}catch{};throw new Error(message)}
   const blob=await r.blob();if(!blob.size)throw new Error("The résumé download was empty.");
   const url=URL.createObjectURL(blob),link=document.createElement("a"),cd=r.headers.get("content-disposition")||"";
   const utf=cd.match(/filename\*=UTF-8''([^;]+)/i),plain=cd.match(/filename="?([^";]+)"?/i);let filename=application.resumeName||"resume";
   try{filename=utf?.[1]?decodeURIComponent(utf[1]):plain?.[1]||filename}catch{}
   link.href=url;link.download=filename;link.style.display="none";document.body.appendChild(link);link.click();
   setTimeout(()=>{link.remove();URL.revokeObjectURL(url)},2500);
  }catch(e){alert(e.message||"Unable to download résumé")}finally{setBusy(false)}
 }
 return <section className="records-table-page applications-manager">
  <div className="premium-data-table application-table">
   <div className="premium-data-head application-head"><span>Applicant</span><span>Role</span><span>Contact</span><span>Status</span><span>Submitted</span><span>Actions</span></div>
   {rows.map((row,i)=><article className="premium-data-row application-row" key={row.id||i} onClick={()=>open(row)}>
    <div className="generic-primary"><span className="record-monogram">{String(row.name||"A").slice(0,1).toUpperCase()}</span><span><b>{row.name||"—"}</b><small>{row.email||"—"}</small></span></div>
    <div className="application-role"><b>{row.jobTitle||"Open application"}</b><small>{row.jobId||""}</small></div>
    <div className="application-contact"><Mail/><span>{row.email||"—"}</span>{row.phone&&<><Phone/><span>{row.phone}</span></>}</div>
    <div><b className={`status-badge ${row.status||"new"}`}>{statusLabel(row.status)}</b></div>
    <div className="table-date">{row.createdAt?new Date(row.createdAt).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"—"}</div>
    <div className="application-actions"><button title="Open application" onClick={e=>{e.stopPropagation();open(row)}}><Eye/></button>{row.hasResume&&<button title="Download résumé" onClick={e=>{e.stopPropagation();downloadResume(row)}}><Download/></button>}</div>
   </article>)}
   {!rows.length&&<div className="table-empty"><FileText/><h3>No applications yet.</h3><p>Applications submitted through public careers will appear here.</p></div>}
  </div>
  {selected&&<div className="drawer application-drawer"><button className="drawer-close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">APPLICATION / {selected.id}</span><h2>{selected.name}</h2><p className="application-drawer-sub"><Mail/>{selected.email}{selected.phone&&<><span>·</span><Phone/>{selected.phone}</>}</p>
   <div className="application-summary-grid"><div><small>ROLE</small><b>{selected.jobTitle||"Open application"}</b></div><div><small>SUBMITTED</small><b>{selected.createdAt?new Date(selected.createdAt).toLocaleString():"—"}</b></div></div>
   <div className="application-link-row">{safeLink(selected.linkedin)&&<a href={safeLink(selected.linkedin)} target="_blank" rel="noreferrer"><ExternalLink/>LinkedIn</a>}{safeLink(selected.portfolio)&&<a href={safeLink(selected.portfolio)} target="_blank" rel="noreferrer"><ExternalLink/>Portfolio</a>}{(selected.hasResume||selected.resumeName)&&<button onClick={()=>downloadResume(selected)}><Download/>Download résumé{selected.resumeName?` · ${selected.resumeName}`:""}</button>}</div>
   {selected.coverNote&&<div className="application-cover-note"><small>COVER NOTE</small><p>{selected.coverNote}</p></div>}
   <label><span>Application status</span><select value={selected.status||"new"} onChange={e=>setSelected({...selected,status:e.target.value})}>{statuses.map(x=><option key={x} value={x}>{statusLabel(x)}</option>)}</select></label>
   <label><span>Assessment link</span><input type="url" placeholder="https://assessment.example.com/..." value={selected.assessmentLink||""} onChange={e=>setSelected({...selected,assessmentLink:e.target.value})}/><small>When present, the applicant email includes an “Open assessment” button.</small></label>
   <label><span>Online meeting link</span><input type="url" placeholder="https://meet.google.com/..." value={selected.meetingLink||""} onChange={e=>setSelected({...selected,meetingLink:e.target.value})}/><small>When present, the applicant email includes a “Join online meeting” button.</small></label>
   <label><span>Message to applicant</span><textarea placeholder="Optional context for this update…" value={selected.updateMessage||""} onChange={e=>setSelected({...selected,updateMessage:e.target.value})}/><small>This appears inside the branded applicant email.</small></label>
   <label><span>Internal note</span><textarea placeholder="Private hiring note — never emailed to the applicant." value={internalNote} onChange={e=>setInternalNote(e.target.value)}/></label>
   {!!selected.notes?.length&&<div className="application-notes"><small>INTERNAL HISTORY</small>{[...selected.notes].reverse().map((n,i)=><div key={i}><p>{n.text}</p><time>{n.at?new Date(n.at).toLocaleString():""}</time></div>)}</div>}
   <div className="inspector-actions application-action-stack"><button className="primary" disabled={busy} onClick={save}><Save/>{busy?"Updating…":"Save update + email applicant"}</button><button className="secondary" disabled={busy} onClick={resend}><Send/>Resend current update</button></div>
   <small className="booking-email-note">Every saved application update sends a branded Xynysys email. Assessment and meeting links are included automatically when provided. Internal notes stay private.</small>
  </div>}
 </section>
}
function RecordsPage({title,rows,columns}){
 return <section className="records-table-page">
  <div className="records-summary"><div><span>BUSINESS OPERATIONS</span><h2>{title}</h2><p>{rows.length} {rows.length===1?"record":"records"} available</p></div></div>
  <div className="premium-data-table generic-record-table">
   <div className="premium-data-head generic-record-head">{columns.map(([,label])=><span key={label}>{label}</span>)}</div>
   {rows.map((row,i)=><article className="premium-data-row generic-record-row" key={row.id||i}>{columns.map(([key],idx)=><div key={key} className={idx===0?"generic-primary":""}>{idx===0&&<span className="record-monogram">{String(row[key]||row.name||row.title||"R").slice(0,1).toUpperCase()}</span>}<span><b>{key==="start"&&row[key]?new Date(row[key]).toLocaleString():String(row[key]??"—")}</b>{idx===0&&row.email&&<small>{row.email}</small>}</span></div>)}</article>)}
   {!rows.length&&<div className="table-empty"><b>No {title.toLowerCase()} yet.</b><p>New website activity will appear here automatically.</p></div>}
  </div>
 </section>
}
function ActivityPage({rows}){return <section className="activity-timeline surface"><header><span>CMS ACTIVITY</span><h2>Operational history</h2></header>{rows.map(x=><article key={x.id}><span className="activity-avatar">{String(x.action||"?")[0].toUpperCase()}</span><div><b>{x.action} · {x.entity}</b><p>{x.meta?.title||x.entityId}</p><small>{new Date(x.at).toLocaleString()}</small></div></article>)}</section>}
function SiteSettings({value,setValue}){const[busy,setBusy]=useState(false),[integrations,setIntegrations]=useState(null);useEffect(()=>{api("/api/admin/integrations").then(async r=>r.ok&&setIntegrations(await r.json()))},[]);async function save(){setBusy(true);const r=await api("/api/admin/site-settings",{method:"PUT",body:JSON.stringify(value)});if(r.ok)setValue(await r.json());setBusy(false)}return <section className="settings-grid"><article className="surface settings-card"><span className="eyebrow">GLOBAL WEBSITE</span><h2>Website behavior</h2><label><span>LinkedIn</span><input value={value.social?.linkedin||""} onChange={e=>setValue({...value,social:{...value.social,linkedin:e.target.value}})}/></label><label><span>GitHub</span><input value={value.social?.github||""} onChange={e=>setValue({...value,social:{...value.social,github:e.target.value}})}/></label><label className="toggle-card"><input type="checkbox" checked={value.welcome?.enabled!==false} onChange={e=>setValue({...value,welcome:{...value.welcome,enabled:e.target.checked}})}/><span><b>Welcome experience</b><small>Show the public-site introduction modal.</small></span></label><label><span>Welcome title · supports [gradient]text[/gradient]</span><input value={value.welcome?.title||""} onChange={e=>setValue({...value,welcome:{...value.welcome,title:e.target.value}})}/></label><label><span>Welcome gradient words · must exist in title</span><input value={value.welcome?.accent||""} onChange={e=>setValue({...value,welcome:{...value.welcome,accent:e.target.value}})} placeholder="Exact words already present in the title"/></label><label><span>Welcome message</span><textarea value={value.welcome?.message||""} onChange={e=>setValue({...value,welcome:{...value.welcome,message:e.target.value}})}/></label><button className="primary" onClick={save}><Save/>{busy?"Saving…":"Save website settings"}</button></article>{integrations&&<article className="surface settings-card"><span className="eyebrow">INTEGRATIONS</span><h2>Delivery diagnostics</h2><IntegrationStatus name="Cloudinary" x={integrations.cloudinary}/><IntegrationStatus name="Resend" x={integrations.resend}/><button className="secondary" onClick={async()=>{const r=await api("/api/admin/integrations/resend/test",{method:"POST",body:JSON.stringify({})}),j=await r.json();alert(r.ok?"Test email sent to your CMS account.":j.error||"Resend test failed")}}><Send/>Send test email</button><p className="integration-note">Resend needs a verified sender/domain matching MAIL_FROM. Cloudinary credentials are verified server-side with an authenticated API ping.</p></article>}</section>}
function IntegrationStatus({name,x}){return <div className="integration-status"><b>{name}</b><span className={x.ok||x.configured?"ok":"bad"}>{x.ok?"Connected":x.configured?"Configured":"Missing"}</span><small>{x.error||x.note||x.cloudName||x.from||""}</small></div>}
function BookingRules({value,setValue}){const[busy,setBusy]=useState(false);async function save(){setBusy(true);const r=await api("/api/admin/booking-settings",{method:"PUT",body:JSON.stringify(value)});if(r.ok)setValue(await r.json());setBusy(false)}return <section className="settings-grid"><article className="surface settings-card"><span className="eyebrow">PUBLIC BOOKING</span><h2>Discovery-call rules</h2><p>These controls govern website availability only. Internal team scheduling belongs in Xynysys Workspace.</p><label className="toggle-card"><input type="checkbox" checked={value.enabled!==false} onChange={e=>setValue({...value,enabled:e.target.checked})}/><span><b>Online booking enabled</b><small>Allow visitors to reserve a discovery call.</small></span></label><label><span>Booking headline · supports [gradient]text[/gradient]</span><input value={value.title||""} onChange={e=>setValue({...value,title:e.target.value})}/></label><label><span>Booking gradient words · must exist in headline</span><input value={value.titleAccent||""} onChange={e=>setValue({...value,titleAccent:e.target.value})} placeholder="Exact words already present in the headline"/></label><label><span>Booking subtitle</span><textarea value={value.subtitle||""} onChange={e=>setValue({...value,subtitle:e.target.value})}/></label><div className="field-grid"><label><span>Start time</span><input type="time" value={value.startTime||"09:00"} onChange={e=>setValue({...value,startTime:e.target.value})}/></label><label><span>End time</span><input type="time" value={value.endTime||"18:00"} onChange={e=>setValue({...value,endTime:e.target.value})}/></label><label><span>Duration</span><input type="number" value={value.durationMinutes||30} onChange={e=>setValue({...value,durationMinutes:+e.target.value})}/></label><label><span>Booking window (days)</span><input type="number" value={value.bookingWindowDays||30} onChange={e=>setValue({...value,bookingWindowDays:+e.target.value})}/></label></div><button className="primary" onClick={save}><Save/>{busy?"Saving…":"Save booking rules"}</button></article></section>}
