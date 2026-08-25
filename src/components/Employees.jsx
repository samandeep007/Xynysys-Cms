import React,{useEffect,useState}from"react";
import{Plus,ShieldCheck,UserRound,UserX,KeyRound,X,Save}from"lucide-react";
import{api}from"../lib.js";
const roleHelp={Admin:"Full CMS access, security and employee administration.",Editor:"Create and manage public website content, media and taxonomy.",Viewer:"Read-only access to CMS content and business records."};
export default function Employees({me}){
 const[rows,setRows]=useState([]),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const[form,setForm]=useState({name:"",email:"",password:"",role:"Viewer"});
 const load=async()=>{const r=await api("/api/admin/employees");if(r.ok)setRows(await r.json())};
 useEffect(()=>{load()},[]);
 async function create(e){e.preventDefault();setBusy(true);setError("");const r=await api("/api/admin/employees",{method:"POST",body:JSON.stringify(form)}),j=await r.json();if(r.ok){setOpen(false);setForm({name:"",email:"",password:"",role:"Viewer"});load()}else setError(j.error||"Unable to create employee");setBusy(false)}
 async function patch(row,changes){const r=await api(`/api/admin/employees/${row.id}`,{method:"PATCH",body:JSON.stringify(changes)});if(r.ok)load();else{const j=await r.json();alert(j.error||"Unable to update employee")}}
 async function reset(row){const password=prompt(`Set a new password for ${row.name} (minimum 10 characters):`);if(!password)return;const r=await api(`/api/admin/employees/${row.id}/reset-password`,{method:"POST",body:JSON.stringify({password})});if(!r.ok){const j=await r.json();alert(j.error||"Unable to reset password")}}
 return <section className="employees-page">
  <header className="surface-head"><div><span>ACCESS CONTROL</span><h2>CMS employees</h2><p>Keep access simple: Admin, Editor and Viewer.</p></div><button className="primary" onClick={()=>setOpen(true)}><Plus/>Add employee</button></header>
  <div className="role-summary">
   {Object.entries(roleHelp).map(([role,help])=><article key={role}><ShieldCheck/><div><b>{role}</b><p>{help}</p></div><strong>{rows.filter(x=>x.role===role&&x.active).length}</strong></article>)}
  </div>
  <div className="employee-table surface">
   <div className="employee-head"><span>Employee</span><span>Role</span><span>Status</span><span>Last login</span><span>Actions</span></div>
   {rows.map(row=><article key={row.id}><div className="employee-person"><span>{row.name?.split(" ").map(x=>x[0]).slice(0,2).join("")}</span><div><b>{row.name}</b><small>{row.email}</small></div></div><select value={row.role} disabled={row.id===me?.id} onChange={e=>patch(row,{role:e.target.value})}><option>Admin</option><option>Editor</option><option>Viewer</option></select><b className={`employee-status ${row.active?"active":"inactive"}`}>{row.active?"Active":"Inactive"}</b><span className="last-login">{row.lastLoginAt?new Date(row.lastLoginAt).toLocaleString():"Never"}</span><div className="employee-actions"><button onClick={()=>reset(row)}><KeyRound/>Reset password</button><button disabled={row.id===me?.id} className={row.active?"danger":""} onClick={()=>patch(row,{active:!row.active})}>{row.active?<UserX/>:<UserRound/>}{row.active?"Deactivate":"Activate"}</button></div></article>)}
  </div>
  {open&&<div className="modal" onMouseDown={()=>setOpen(false)}><form className="employee-modal" onMouseDown={e=>e.stopPropagation()} onSubmit={create}><button type="button" className="modal-x" onClick={()=>setOpen(false)}><X/></button><span className="eyebrow">NEW CMS EMPLOYEE</span><h2>Create access.</h2><p>Choose the smallest role that lets the employee do their job.</p><label><span>Name</span><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label><span>Work email</span><input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label><span>Temporary password</span><input required type="password" minLength="10" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><label><span>Role</span><select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option>Viewer</option><option>Editor</option><option>Admin</option></select><small>{roleHelp[form.role]}</small></label>{error&&<div className="login-error">{error}</div>}<button className="primary" disabled={busy}><Save/>{busy?"Creating…":"Create employee"}</button></form></div>}
 </section>
}