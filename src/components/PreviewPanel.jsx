import React,{useState}from"react";
import{Monitor,Tablet,Smartphone,ExternalLink}from"lucide-react";
import{PUBLIC_SITE,token,contentPaths}from"../lib.js";
export default function PreviewPanel({tab,form}){
 const[mode,setMode]=useState("desktop");
 const prefix=contentPaths[tab],url=prefix&&form.slug?`${PUBLIC_SITE}${prefix}${form.slug}?preview=${encodeURIComponent(token())}`:"";
 return <aside className="preview-panel"><header><div><span>LIVE PREVIEW</span><b>{mode}</b></div><nav>{[["desktop",Monitor],["tablet",Tablet],["mobile",Smartphone]].map(([m,I])=><button key={m} className={mode===m?"active":""} onClick={()=>setMode(m)}><I/></button>)}{url&&<a href={url} target="_blank" rel="noreferrer"><ExternalLink/></a>}</nav></header><div className={`preview-frame ${mode}`}>{url?<iframe key={url} src={url} title="Website preview"/>:<div className="preview-empty"><Monitor/><h3>Preview becomes available after a slug is set.</h3><p>Your published website rendering appears here.</p></div>}</div></aside>
}