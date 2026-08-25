
export const PUBLIC_SITE=(import.meta.env.VITE_PUBLIC_SITE_URL||"https://xynysys.com").replace(/\/$/,"");
export const token=()=>localStorage.getItem("xynysys_admin")||"";
export async function api(url,opts={}){
  const r=await fetch(url,{...opts,headers:{...(opts.body instanceof FormData?{}:{"Content-Type":"application/json"}),Authorization:`Bearer ${token()}`,...opts.headers}});
  if(r.status===401){localStorage.removeItem("xynysys_admin");location.reload();throw new Error("Session expired")}
  return r;
}
export const contentEndpoint=tab=>tab==="projects"?"featured":tab;
export const contentTabs=["projects","services","insights","testimonials","jobs"];
export const contentPaths={projects:"/work/",services:"/services/",insights:"/insights/",jobs:"/careers/"};
export const statusLabels={draft:"Draft",review:"In review",scheduled:"Scheduled",published:"Published",archived:"Archived"};
export const statusOrder=["draft","review","scheduled","published","archived"];
export function scoreContent(x={}){
  const checks=[
    ["Title",Boolean(x.title||x.name)],
    ["Slug",x.kind==="testimonial"||Boolean(x.slug)],
    ["SEO title",x.kind==="testimonial"||Boolean(x.seoTitle)],
    ["SEO description",x.kind==="testimonial"||Boolean(x.seoDescription)],
    ["Image",!["featured","insight"].includes(x.kind)||Boolean(x.imageUrl)],
    ["Content",x.kind==="testimonial"||Boolean(x.bodyHtml||x.descriptionHtml||x.summary||x.challengeHtml)]
  ];
  return {score:Math.round(checks.filter(x=>x[1]).length/checks.length*100),checks};
}
export function prettyDate(v){return v?new Date(v).toLocaleString():"—"}
