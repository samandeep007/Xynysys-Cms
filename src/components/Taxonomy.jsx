import React,{useEffect,useState}from"react";
import{Save,Tags}from"lucide-react";import{api}from"../lib.js";

const fields=[["industries","Industries"],["technologies","Technologies"],["categories","Categories"],["authors","Authors"],["tags","Tags"]];
function toList(value){
 if(Array.isArray(value))return value.map(x=>String(x??"")).filter(Boolean);
 if(typeof value==="string")return value.split(",").map(x=>x.trim()).filter(Boolean);
 if(value==null)return [];
 return [String(value)].filter(Boolean);
}
function normalizeTaxonomy(value={}){
 const src=value&&typeof value==="object"?value:{};
 return Object.fromEntries(fields.map(([key])=>[key,toList(src[key])]));
}
export default function Taxonomy(){
 const[s,setS]=useState(null),[msg,setMsg]=useState("");
 useEffect(()=>{api("/api/admin/taxonomy").then(r=>r.json()).then(v=>setS(normalizeTaxonomy(v))).catch(()=>setS(normalizeTaxonomy()))},[]);
 if(!s)return null;
 const set=(k,v)=>setS(prev=>({...prev,[k]:toList(v)}));
 async function save(){
  const payload=normalizeTaxonomy(s);
  const r=await api("/api/admin/taxonomy",{method:"PUT",body:JSON.stringify(payload)});
  if(r.ok){setS(normalizeTaxonomy(await r.json()));setMsg("Taxonomy saved.");setTimeout(()=>setMsg(""),2500)}
 }
 return <section className="taxonomy"><header className="surface-head"><div><span>CONTENT SYSTEM</span><h2>Taxonomy</h2><p>Reusable vocabularies keep website content consistent.</p></div><button className="primary" onClick={save}><Save/>Save taxonomy</button></header>{msg&&<div className="toast-inline">{msg}</div>}<div className="taxonomy-grid">{fields.map(([k,l])=><article key={k}><Tags/><h3>{l}</h3><p>Comma-separated reusable values.</p><textarea value={toList(s[k]).join(", ")} onChange={e=>set(k,e.target.value)}/></article>)}</div></section>
}
