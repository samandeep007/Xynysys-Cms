import React,{useEffect,useState}from'react';
import{Plus,Save,Trash2,Link2,Type,Globe2}from'lucide-react';
import{api}from'../lib.js';

const clone=x=>JSON.parse(JSON.stringify(x));
const TextField=({label,value,onChange,multiline=false,type='text'})=><label className="copy-field"><span>{label}</span>{multiline?<textarea value={value??''} onChange={e=>onChange(e.target.value)}/>:<input type={type} value={value??''} onChange={e=>onChange(type==='number'?Number(e.target.value):e.target.value)}/>}</label>;

const sectionFields={
 hero:[['Eyebrow','eyebrow'],['Location label','location'],['Headline line 1','line1'],['Headline line 2','line2'],['Headline accent line','line3'],['Body copy','body','textarea'],['Primary CTA','primaryCta'],['Secondary CTA','secondaryCta']],
 capabilities:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['Intro eyebrow','introEyebrow'],['Intro statement','introTitle','textarea'],['All services label','linkLabel']],
 approach:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['Closing statement','closing','textarea']],
 industries:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['Intro statement','introTitle','textarea'],['Intro body','introBody','textarea']],
 why:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea']],
 work:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['All work label','linkLabel']],
 builder:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['Full builder label','linkLabel'],['Result title','resultTitle'],['Full page headline','pageTitle'],['Full page accent','pageAccent'],['Full page body','pageBody','textarea'],['Planning disclaimer','disclaimer','textarea']],
 insights:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea']],
 testimonials:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['Empty-state title','emptyTitle'],['Empty-state body','emptyBody','textarea'],['Proof 1 title','proof1Title'],['Proof 1 body','proof1Body','textarea'],['Proof 2 title','proof2Title'],['Proof 2 body','proof2Body','textarea'],['Proof 3 title','proof3Title'],['Proof 3 body','proof3Body','textarea']],
 location:[['Eyebrow','eyebrow'],['Headline','title'],['Accent line','accent'],['Body copy','body','textarea'],['City','city'],['Province','province'],['Country','country'],['Operating model','model'],['Latitude','latitude','number'],['Longitude','longitude','number'],['Coordinates label','coordinates']],
 contact:[['Eyebrow','eyebrow'],['Headline line 1','title'],['Headline line 2','middle'],['Headline accent','accent'],['Body copy','body','textarea'],['Email','email'],['Location label','location'],['Success message','successMessage'],['Form note','formNote','textarea']]
};
const labels={hero:'Hero',capabilities:'Capabilities',approach:'Approach',industries:'Industries',why:'Why Xynysys',work:'Selected Work',builder:'System Builder',insights:'Insights',testimonials:'Testimonials',location:'Location / Map',contact:'Contact / Lead Form'};

export default function WebsiteContent(){
 const[data,setData]=useState(null),[busy,setBusy]=useState(false),[saved,setSaved]=useState('');
 useEffect(()=>{api('/api/admin/site-content').then(r=>r.json()).then(setData)},[]);
 if(!data)return <div className="surface copy-loading">Loading website content…</div>;
 const update=(path,value)=>{const n=clone(data);let cur=n;for(let i=0;i<path.length-1;i++){if(cur[path[i]]==null)cur[path[i]]={};cur=cur[path[i]]}cur[path.at(-1)]=value;setData(n);setSaved('')};
 async function save(){setBusy(true);const r=await api('/api/admin/site-content',{method:'PUT',body:JSON.stringify(data)});if(r.ok){setData(await r.json());setSaved('Saved to website content API.')}setBusy(false)}
 const addNav=()=>update(['navigation','links'],[...(data.navigation?.links||[]),{label:'New link',href:'/'}]);
 const addFooterGroup=()=>update(['footer','groups'],[...(data.footer?.groups||[]),{title:'New group',links:[]}]);

 const renderSection=(key)=>{const value=data.home?.[key]||{};return <article className="copy-section" key={key}><header><Type/><div><b>{labels[key]}</b><small>Current public v235 section. Changes update copy only; frontend structure and styling remain unchanged.</small></div></header><div className="copy-grid">{(sectionFields[key]||[]).map(([label,field,kind])=><TextField key={field} label={label} value={value[field]} multiline={kind==='textarea'} type={kind==='number'?'number':'text'} onChange={v=>update(['home',key,field],v)}/>)}</div>{key==='approach'&&<ObjectList title="Approach steps" rows={value.steps||[]} fields={[['Title','title'],['Lead','lead'],['Body','body'],['Terms (comma separated)','terms']]} onChange={rows=>update(['home','approach','steps'],rows)} max={4}/>} {key==='why'&&<ObjectList title="Why Xynysys points" rows={value.items||[]} fields={[['Title','title'],['Body','body']]} onChange={rows=>update(['home','why','items'],rows)} max={4}/>} {key==='builder'&&<QuestionList rows={value.questions||[]} onChange={rows=>update(['home','builder','questions'],rows)}/>}</article>};

 return <section className="website-copy-page">
  <header className="surface-head"><div><span>PUBLIC WEBSITE / CURRENT SITE</span><h2>Website content</h2><p>This editor now mirrors the current Xynysys public website. Design, animation and component structure stay in the frontend; copy and published content come from this CMS.</p></div><button className="primary" onClick={save} disabled={busy}><Save/>{busy?'Saving…':'Save website content'}</button></header>
  {saved&&<div className="toast-inline">{saved}</div>}
  <article className="copy-section global-copy"><header><Globe2/><div><b>Global labels</b><small>Shared public website labels</small></div></header><div className="copy-grid"><TextField label="Announcement" value={data.global?.announcement} onChange={v=>update(['global','announcement'],v)}/><TextField label="Primary CTA" value={data.global?.primaryCta} onChange={v=>update(['global','primaryCta'],v)}/><TextField label="Secondary CTA" value={data.global?.secondaryCta} onChange={v=>update(['global','secondaryCta'],v)}/></div></article>
  {Object.keys(sectionFields).map(renderSection)}

  <article className="copy-section"><header><Type/><div><b>Secondary page heroes</b><small>Services, Work, Insights, Careers and booking page copy</small></div></header>{Object.entries(data.pages||{}).map(([key,page])=><section key={key} className="footer-group-editor"><header><b>{key}</b></header><div className="copy-grid"><TextField label="Kicker" value={page.kicker} onChange={v=>update(['pages',key,'kicker'],v)}/><TextField label="Title" value={page.title} onChange={v=>update(['pages',key,'title'],v)}/>{page.accent!==undefined&&<TextField label="Accent / second line" value={page.accent} onChange={v=>update(['pages',key,'accent'],v)}/>}<TextField multiline label="Body" value={page.body} onChange={v=>update(['pages',key,'body'],v)}/></div></section>)}</article>

  <article className="copy-section"><header><Link2/><div><b>Navigation</b><small>Public header labels and destinations</small></div><button className="secondary" onClick={addNav}><Plus/>Add link</button></header><div className="link-editor">{(data.navigation?.links||[]).map((link,i)=><div key={i}><input value={link.label||''} onChange={e=>update(['navigation','links',i,'label'],e.target.value)}/><input value={link.href||''} onChange={e=>update(['navigation','links',i,'href'],e.target.value)}/><button onClick={()=>update(['navigation','links'],data.navigation.links.filter((_,x)=>x!==i))}><Trash2/></button></div>)}</div></article>

  <article className="copy-section"><header><Link2/><div><b>Footer</b><small>Footer statement, copyright and link groups</small></div><button className="secondary" onClick={addFooterGroup}><Plus/>Add group</button></header><div className="copy-grid"><TextField label="Footer statement" value={data.footer?.tagline} onChange={v=>update(['footer','tagline'],v)}/><TextField label="Copyright" value={data.footer?.copyright} onChange={v=>update(['footer','copyright'],v)}/></div><div className="footer-group-editor">{(data.footer?.groups||[]).map((group,g)=><section key={g}><header><input value={group.title||''} onChange={e=>update(['footer','groups',g,'title'],e.target.value)}/><button onClick={()=>{const n=clone(data.footer.groups);n[g].links.push({label:'New link',href:'/'});update(['footer','groups'],n)}}><Plus/>Link</button><button onClick={()=>update(['footer','groups'],data.footer.groups.filter((_,x)=>x!==g))}><Trash2/></button></header>{(group.links||[]).map((link,l)=><div key={l}><input value={link.label||''} onChange={e=>update(['footer','groups',g,'links',l,'label'],e.target.value)}/><input value={link.href||''} onChange={e=>update(['footer','groups',g,'links',l,'href'],e.target.value)}/><button onClick={()=>{const n=clone(data.footer.groups);n[g].links=n[g].links.filter((_,x)=>x!==l);update(['footer','groups'],n)}}><Trash2/></button></div>)}</section>)}</div></article>

  <article className="copy-section"><header><Type/><div><b>Legal pages</b><small>Public privacy, terms, cookies and accessibility copy</small></div></header>{Object.entries(data.legal||{}).map(([key,page])=><section className="footer-group-editor" key={key}><header><TextField label={`${key} title`} value={page.title} onChange={v=>update(['legal',key,'title'],v)}/></header><ObjectList title={`${key} sections`} rows={page.sections||[]} fields={[['Heading','title'],['Body','body']]} onChange={rows=>update(['legal',key,'sections'],rows)}/></section>)}</article>
 </section>
}

function ObjectList({title,rows,fields,onChange,max=20}){
 const setField=(i,key,value)=>{const n=clone(rows);if(key==='terms')n[i][key]=String(value).split(',').map(x=>x.trim()).filter(Boolean);else n[i][key]=value;onChange(n)};
 return <div className="footer-group-editor"><header><b>{title}</b>{rows.length<max&&<button className="secondary" onClick={()=>onChange([...rows,{}])}><Plus/>Add</button>}</header>{rows.map((row,i)=><section key={i}><div className="copy-grid">{fields.map(([label,key])=><TextField key={key} multiline={key==='body'} label={label} value={key==='terms'?(row[key]||[]).join(', '):row[key]} onChange={v=>setField(i,key,v)}/>)}</div><button onClick={()=>onChange(rows.filter((_,x)=>x!==i))}><Trash2/>Remove</button></section>)}</div>
}
function QuestionList({rows,onChange}){
 const set=(i,key,value)=>{const n=clone(rows);n[i][key]=key==='options'?String(value).split(',').map(x=>x.trim()).filter(Boolean):value;onChange(n)};
 return <div className="footer-group-editor"><header><b>System Builder questions</b>{rows.length<3&&<button className="secondary" onClick={()=>onChange([...rows,{k:'STEP',q:'Question',options:[]}])}><Plus/>Add</button>}</header>{rows.map((row,i)=><section key={i}><div className="copy-grid"><TextField label="Key" value={row.k} onChange={v=>set(i,'k',v)}/><TextField label="Question" value={row.q} onChange={v=>set(i,'q',v)}/><TextField label="Options (comma separated)" value={(row.options||[]).join(', ')} onChange={v=>set(i,'options',v)}/></div></section>)}</div>
}
