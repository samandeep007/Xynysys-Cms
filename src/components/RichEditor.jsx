import React,{useEffect,useRef}from"react";
import{Bold,Italic,List,ListOrdered,Link2,Quote,Heading2,Heading3,Code2,Undo2,Redo2}from"lucide-react";
export default function RichEditor({value,onChange}){
 const ref=useRef(null);
 useEffect(()=>{if(ref.current&&ref.current.innerHTML!==String(value||""))ref.current.innerHTML=value||""},[value]);
 const run=(cmd,val)=>{ref.current?.focus();document.execCommand(cmd,false,val);onChange(ref.current?.innerHTML||"")};
 const link=()=>{const u=prompt("Link URL");if(u)run("createLink",u)};
 const tools=[
  ["bold",<Bold/>],["italic",<Italic/>],["formatBlock",<Heading2/>,"h2"],["formatBlock",<Heading3/>,"h3"],
  ["insertUnorderedList",<List/>],["insertOrderedList",<ListOrdered/>],["formatBlock",<Quote/>,"blockquote"],["formatBlock",<Code2/>,"pre"],
  ["undo",<Undo2/>],["redo",<Redo2/>]
 ];
 return <div className="editor-rte"><div className="editor-rte-tools">{tools.map(([c,i,v],n)=><button type="button" key={n} onClick={()=>run(c,v)}>{i}</button>)}<button type="button" onClick={link}><Link2/></button></div><div ref={ref} contentEditable className="editor-rte-body" onInput={e=>onChange(e.currentTarget.innerHTML)} /></div>
}