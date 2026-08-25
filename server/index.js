import 'dotenv/config';
import express from'express';
import cors from'cors';
import mongoose from'mongoose';
import jwt from'jsonwebtoken';
import crypto from'node:crypto';
import path from'node:path';
import fs from'node:fs';
import{fileURLToPath}from'node:url';
import multer from'multer';
import{v2 as cloudinary}from'cloudinary';
import{Resend}from'resend';

const production=process.argv.includes('--production')||process.env.NODE_ENV==='production';
const PORT=Number(process.env.PORT||8787);
const MONGODB_URI=process.env.MONGODB_URI;
const JWT_SECRET=process.env.JWT_SECRET||'development-only-change-me';
if(!MONGODB_URI)throw new Error('MONGODB_URI is required.');
if(production&&JWT_SECRET==='development-only-change-me')throw new Error('JWT_SECRET is required in production.');
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(__dirname,'..');
const app=express();
app.disable('x-powered-by');app.set('trust proxy',1);

// Email branding is served from the CMS itself instead of CID attachments.
// Gmail was receiving the CID file as a normal attachment but not resolving it
// inside the HTML body. A stable HTTPS image is far more reliable across Gmail,
// Apple Mail and Outlook, and the asset has its own baked black background so
// dark-mode color inversion cannot make the white mark disappear.
const emailLogoPath=path.join(root,'public','assets','xynysys-email-lockup.png');
function emailLogoUrl(){
  const configured=String(process.env.EMAIL_LOGO_URL||'').trim();
  if(configured){try{const u=new URL(configured);if(u.protocol==='https:')return u.toString()}catch{}}
  const cmsBase=String(process.env.CMS_PUBLIC_URL||process.env.CMS_ORIGIN||'https://cms.xynysys.com').split(',')[0].trim().replace(/\/$/,'');
  try{const u=new URL(cmsBase);if(u.protocol==='https:')return `${u.origin}/email-assets/xynysys-logo.png?v=5106`}catch{}
  return 'https://cms.xynysys.com/email-assets/xynysys-logo.png?v=5106';
}

function configuredOrigins(){
  const raw=[
    process.env.PUBLIC_SITE_ORIGIN||'http://localhost:5173',
    process.env.PUBLIC_SITE_URL||'',
    process.env.CMS_ORIGIN||'http://localhost:8787'
  ].flatMap(v=>String(v||'').split(',')).map(v=>v.trim()).filter(Boolean);
  const out=new Set();
  for(const value of raw){
    try{
      const origin=new URL(value).origin;
      out.add(origin);
      const u=new URL(origin);
      if(u.hostname.startsWith('www.')){u.hostname=u.hostname.slice(4);out.add(u.origin)}
      else if(!['localhost','127.0.0.1'].includes(u.hostname)){u.hostname=`www.${u.hostname}`;out.add(u.origin)}
    }catch{}
  }
  return [...out];
}
const origins=configuredOrigins();
app.use(cors({origin(origin,cb){if(!origin||origins.includes(origin))return cb(null,true);cb(new Error('Origin not allowed'));},credentials:false,methods:['GET','POST','PUT','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization']}));
app.use(express.json({limit:'2mb'}));app.use(express.urlencoded({extended:false,limit:'2mb'}));
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});next()});

function configureCloudinary(){const raw=process.env.CLOUDINARY_URL;if(raw){try{const u=new URL(raw);cloudinary.config({cloud_name:u.hostname,api_key:decodeURIComponent(u.username),api_secret:decodeURIComponent(u.password),secure:true});return}catch{}}cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET,secure:true});}
configureCloudinary();
const cloudinaryReady=()=>!!cloudinary.config().cloud_name&&!!cloudinary.config().api_key&&!!cloudinary.config().api_secret;
const resend=process.env.RESEND_API_KEY?new Resend(process.env.RESEND_API_KEY):null;
async function sendEmail({to,subject,html}){
  if(!resend||!to)return {ok:false,error:!resend?'RESEND_API_KEY is not configured.':'Recipient is missing.'};
  try{
    const payload={
      from:process.env.MAIL_FROM||'Xynysys <support@xynysys.com>',
      to:Array.isArray(to)?to:[to],
      subject,
      html
    };
    const result=await resend.emails.send(payload);
    if(result?.error){console.error('[resend]',result.error);return {ok:false,error:result.error.message||'Resend rejected the message.'}}
    return {ok:true,id:result?.data?.id||result?.id||''};
  }catch(e){console.error('[resend]',e);return {ok:false,error:e.message||'Email delivery failed.'}}
}

const noteSchema=new mongoose.Schema({text:String,at:{type:Date,default:Date.now}},{_id:false});
const contentSchema=new mongoose.Schema({id:{type:String,unique:true,index:true,default:()=>crypto.randomUUID()},kind:{type:String,index:true,required:true},slug:{type:String,default:''},published:{type:Boolean,default:true}},{strict:false,timestamps:true});
contentSchema.index({kind:1,slug:1},{unique:true,partialFilterExpression:{slug:{$type:'string',$gt:''}}});
const Content=mongoose.model('Content',contentSchema);
const leadSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},name:String,email:String,company:String,phone:String,service:String,message:String,source:String,status:{type:String,default:'new'},estimatedValue:{type:Number,default:0},notes:[noteSchema]},{timestamps:true});
const Lead=mongoose.model('Lead',leadSchema);
const appSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},jobId:String,jobTitle:String,name:String,email:String,phone:String,linkedin:String,portfolio:String,coverNote:String,status:{type:String,default:'new'},notes:[noteSchema],assessmentLink:String,meetingLink:String,updateMessage:String,lastEmailSentAt:Date,statusHistory:[{status:String,at:{type:Date,default:Date.now},by:String}],resume:{publicId:String,assetId:String,format:String,originalName:String},hasResume:{type:Boolean,default:false}},{timestamps:true});
const Application=mongoose.model('Application',appSchema);
const bookingSchema=new mongoose.Schema({
  id:{type:String,unique:true,default:()=>crypto.randomUUID()},manageToken:{type:String,unique:true,default:()=>crypto.randomBytes(24).toString('hex')},
  name:String,email:String,company:String,phone:String,notes:String,start:Date,end:Date,
  status:{type:String,enum:['pending','confirmed','completed','cancelled','no-show'],default:'confirmed'},
  meetingType:{type:String,enum:['online','phone','in-person'],default:'online'},meetingLink:String,location:String,
  calendarSyncStatus:{type:String,default:'not-configured'},lastConfirmationSentAt:Date
},{timestamps:true});
const Booking=mongoose.model('Booking',bookingSchema);
const blockSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},label:String,start:Date,end:Date},{timestamps:true});
const BookingBlock=mongoose.model('BookingBlock',blockSchema);
const settingSchema=new mongoose.Schema({key:{type:String,unique:true,index:true},value:mongoose.Schema.Types.Mixed},{timestamps:true});
const Setting=mongoose.model('Setting',settingSchema);
const auditSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},action:String,entity:String,entityId:String,meta:mongoose.Schema.Types.Mixed,at:{type:Date,default:Date.now}});
const Audit=mongoose.model('Audit',auditSchema);
const analyticsSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},type:String,name:String,path:String,referrer:String,screen:String,at:{type:Date,default:Date.now}});
const Analytics=mongoose.model('Analytics',analyticsSchema);
const subscriberSchema=new mongoose.Schema({id:{type:String,unique:true,default:()=>crypto.randomUUID()},email:{type:String,unique:true,index:true}},{timestamps:true});
const Subscriber=mongoose.model('Subscriber',subscriberSchema);

const employeeSchema=new mongoose.Schema({
  id:{type:String,unique:true,default:()=>crypto.randomUUID()},
  name:{type:String,required:true},
  email:{type:String,unique:true,index:true,required:true},
  passwordHash:{type:String,required:true},
  role:{type:String,enum:['Admin','Editor','Viewer'],default:'Viewer',index:true},
  active:{type:Boolean,default:true,index:true},
  createdBy:{type:String,default:'system'},
  lastLoginAt:Date
},{timestamps:true});
const Employee=mongoose.model('Employee',employeeSchema);

function hashPassword(password){
  const salt=crypto.randomBytes(16).toString('hex');
  const derived=crypto.scryptSync(String(password),salt,64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}
function verifyPassword(password,stored=''){
  try{
    const[scheme,salt,hex]=String(stored).split('$');
    if(scheme!=='scrypt'||!salt||!hex)return false;
    const expected=Buffer.from(hex,'hex');
    const actual=crypto.scryptSync(String(password),salt,expected.length);
    return expected.length===actual.length&&crypto.timingSafeEqual(expected,actual);
  }catch{return false}
}
function publicEmployee(row){
  if(!row)return row;
  const x=serialize(row);delete x.passwordHash;return x;
}


const revisionSchema=new mongoose.Schema({
  id:{type:String,unique:true,default:()=>crypto.randomUUID()},
  contentId:{type:String,index:true,required:true},
  kind:{type:String,index:true,required:true},
  snapshot:mongoose.Schema.Types.Mixed,
  action:{type:String,default:'update'},
  at:{type:Date,default:Date.now,index:true}
});
const Revision=mongoose.model('Revision',revisionSchema);

const mediaSchema=new mongoose.Schema({
  id:{type:String,unique:true,default:()=>crypto.randomUUID()},
  publicId:{type:String,unique:true,index:true},
  url:String,
  secureUrl:String,
  resourceType:{type:String,default:'image'},
  format:String,
  originalName:String,
  width:Number,
  height:Number,
  bytes:Number,
  altText:{type:String,default:''},
  folder:{type:String,default:'xynysys/cms'},
  tags:[String],
  archived:{type:Boolean,default:false}
},{timestamps:true});
const MediaAsset=mongoose.model('MediaAsset',mediaSchema);


const defaultBooking={enabled:true,ctaLabel:'Book a discovery call',title:'Book a free 30-minute discovery call.',titleAccent:'30-minute discovery call',subtitle:'Choose a time and tell us what you want to build.',successMessage:'Your consultation is booked. Check your email for the details.',durationMinutes:30,bufferMinutes:15,timezone:'America/Toronto',startTime:'09:00',endTime:'18:00',workingDays:[1,2,3,4,5],holidays:[],bookingWindowDays:30,minimumNoticeHours:2,calendarIntegrationEnabled:false,calendarId:''};
const defaultSite={social:{linkedin:'',github:'',instagram:'',x:''},welcome:{enabled:true,kicker:'A QUICK INTRODUCTION',title:'Technology should remove friction, not create more of it.',accent:'remove friction',message:'Xynysys helps businesses turn scattered processes, ambitious ideas and outdated systems into clear, scalable digital products.',primaryLabel:'Enter the site',secondaryLabel:'Book a discovery call'},analytics:{googleAnalyticsId:'',clarityId:''}};

const defaultWebsiteContent={
  schemaVersion:2,
  global:{announcement:'',primaryCta:'Start a project',secondaryCta:'Explore capabilities'},
  navigation:{links:[
    {label:'Services',href:'/services'},{label:'Industries',href:'/#industries'},{label:'Work',href:'/work'},{label:'Insights',href:'/insights'},{label:'Company',href:'/careers'}
  ]},
  home:{
    hero:{eyebrow:'SOFTWARE · AI · CLOUD',location:'HAMILTON / CANADA',line1:'Build software',line2:'that becomes an',line3:'advantage.',body:'We design and engineer software systems that make ambitious organizations faster, clearer and more capable.',primaryCta:'Start a project',secondaryCta:'Explore capabilities'},
    capabilities:{eyebrow:'CAPABILITIES',title:'One partner.',accent:'Across the system.',body:'Five connected capabilities. One accountable engineering partner.',introEyebrow:'WHAT WE BUILD',introTitle:'Systems that remove friction and increase operating leverage.',linkLabel:'All services'},
    approach:{eyebrow:'APPROACH',title:'Clarity first.',accent:'Then velocity.',body:'We reduce ambiguity before adding momentum. Four decisions move the work from business reality to a system that keeps improving.',closing:'Every release should make the business more capable.',steps:[
      {title:'Discover',lead:'See the real problem.',body:'Understand how the work actually happens, where friction compounds and what outcome would create real leverage.',terms:['Operating reality','Constraints','Outcome']},
      {title:'Shape',lead:'Make the system explicit.',body:'Turn the problem into boundaries, architecture, sequencing and a first release that can be understood and challenged.',terms:['System boundary','Architecture','Sequence']},
      {title:'Build',lead:'Create useful capability.',body:'Ship observable production increments with quality, feedback and deployment discipline built into the delivery loop.',terms:['Delivery','Quality','Feedback']},
      {title:'Operate',lead:'Keep making it better.',body:'Measure what changed, learn from real usage and evolve the system without creating a new layer of drag.',terms:['Observe','Learn','Evolve']}
    ]},
    industries:{eyebrow:'INDUSTRIES',title:'Different domains.',accent:'Same engineering standard.',body:'We learn the operating context first. The technology follows.',introTitle:'Different constraints. One delivery standard.',introBody:'Security, reliability, integration and usability matter differently in every domain. The engineering discipline stays consistent.'},
    why:{eyebrow:'WHY XYNYSYS',title:'Serious engineering.',accent:'Without the theatre.',body:'The standard is visible in the system after we leave.',items:[
      {title:'One accountable system',body:'Strategy, product, engineering and operations stay connected.'},
      {title:'Useful increments',body:'Every release should create usable business capability.'},
      {title:'Production discipline',body:'Security, observability and deployment are part of the architecture.'},
      {title:'Less operational drag',body:'Good software should simplify work after launch, not create another layer.'}
    ]},
    work:{eyebrow:'SELECTED WORK',title:'Systems measured',accent:'by what changes.',body:'Selected work focused on operating outcomes, not decorative project showcases.',linkLabel:'All case studies'},
    builder:{eyebrow:'06 / SYSTEM BUILDER',title:'Start with the problem.',accent:'Shape the system.',body:'Three decisions create a practical first view of the problem, system boundary and delivery priority.',linkLabel:'Open full builder',resultTitle:'A clearer starting point.',pageTitle:'Start with the business.',pageAccent:'Shape the system.',pageBody:'Three focused questions create a practical first view of the problem, system boundary and first delivery priority.',disclaimer:'This is a directional starting point—not a technical recommendation. A proper discovery conversation validates constraints, risks and architecture.',questions:[
      {k:'PROBLEM',q:'What should become easier?',options:['Manual operations','Disconnected data','Customer experience','AI enablement']},
      {k:'CONTEXT',q:'Where does the friction show up?',options:['Internal teams','Customer journey','Data & reporting','Infrastructure']},
      {k:'PRIORITY',q:'What matters first?',options:['Speed to value','Reliability','Automation','Scalability']}
    ]},
    insights:{eyebrow:'INSIGHTS',title:'Thinking that helps',accent:'technology decisions.',body:'Short, useful perspectives on architecture, AI, product engineering and operating software.'},
    testimonials:{eyebrow:'CLIENT VOICE',title:'Trust is earned',accent:'in the work.',body:'Only approved client feedback belongs here.',emptyTitle:'Client feedback will appear here when published.',emptyBody:'Until then, Xynysys does not fabricate social proof. Published case studies remain the primary evidence.',proof1Title:'Real work',proof1Body:'Case studies are tied to actual published projects.',proof2Title:'Approval first',proof2Body:'Quotes appear only after client approval.',proof3Title:'No theatre',proof3Body:'No placeholder names, logos or invented metrics.'},
    location:{eyebrow:'09 / LOCATION',title:'Local roots.',accent:'Distributed by design.',body:'Hamilton, Ontario, Canada. Built to collaborate across teams, cities and time zones.',city:'Hamilton',province:'Ontario',country:'Canada',model:'Distributed',latitude:43.2557,longitude:-79.8711,coordinates:'43.2557° N / 79.8711° W'},
    contact:{eyebrow:'10 / START A CONVERSATION',title:'What should your business',middle:'be able to do',accent:'next?',body:'Bring the bottleneck, ambition or system that no longer fits. We’ll help turn it into a clearer technical path.',email:'hello@xynysys.com',location:'Hamilton · Ontario · Canada',successMessage:'Received — we’ll be in touch.',formNote:'No sales theatre. Just a useful first conversation.'}
  },
  pages:{
    services:{kicker:'CAPABILITIES',title:'Technology capabilities built around outcomes.',body:'Choose the capability. We’ll connect the system.'},
    work:{kicker:'SELECTED WORK',title:'Systems designed to change how work gets done.',body:'Published case studies, production outcomes and the architecture behind them.'},
    insights:{kicker:'INSIGHTS',title:'Useful thinking for serious technology decisions.',body:'Perspectives on architecture, AI, product engineering and operating software.'},
    careers:{kicker:'CAREERS',title:"Build what's next with us.",body:'Small teams. Serious problems. High engineering standards.'},
    bookCall:{kicker:'BOOK A CALL',title:'Choose a time.',accent:'Bring the idea.',body:'A focused conversation to understand the problem and decide whether there is a useful next step.'}
  },
  legal:{
    privacy:{title:'Privacy',sections:[{title:'Information We Collect',body:'Describe the information Xynysys collects through website forms, bookings and applications.'},{title:'How We Use Information',body:'Describe how submitted information is used to respond, deliver services and operate the website.'},{title:'Service Providers',body:'Describe approved service providers used for hosting, email, media and data operations.'},{title:'Retention and Security',body:'Describe retention and reasonable security practices.'},{title:'Your Choices',body:'Explain how people can request access, correction or deletion where applicable.'},{title:'Contact',body:'Contact Xynysys for privacy questions.'}]},
    terms:{title:'Terms',sections:[{title:'Use of This Website',body:'Terms governing use of the Xynysys website.'},{title:'Services and Proposals',body:'Commercial services are governed by signed proposals or agreements.'},{title:'Intellectual Property',body:'Website content and Xynysys branding remain protected intellectual property.'},{title:'Third-Party Services',body:'Third-party platforms may have their own terms.'},{title:'Limitation',body:'Add jurisdiction-appropriate limitation language before production legal review.'},{title:'Contact',body:'Contact Xynysys with terms questions.'}]},
    cookies:{title:'Cookies',sections:[{title:'Cookies and Similar Technologies',body:'Describe technologies used by the website.'},{title:'Essential Technologies',body:'Essential functionality may require local storage or similar technologies.'},{title:'Analytics',body:'Analytics can be configured through the CMS.'},{title:'Managing Cookies',body:'Explain browser and consent choices.'},{title:'Contact',body:'Contact Xynysys with questions.'}]},
    accessibility:{title:'Accessibility',sections:[{title:'Our Commitment',body:'Xynysys aims to provide an accessible digital experience.'},{title:'Design and Development',body:'Accessibility is considered in design and engineering decisions.'},{title:'Feedback',body:'Contact Xynysys to report accessibility barriers.'}]}
  },
  footer:{tagline:'Software that becomes operating advantage.',copyright:'© Xynysys Corporation. All rights reserved.',groups:[
    {title:'Capabilities',links:[{label:'Services',href:'/services'},{label:'System Builder',href:'/system-builder'},{label:'Selected Work',href:'/work'}]},
    {title:'Thinking',links:[{label:'Insights',href:'/insights'},{label:'Careers',href:'/careers'},{label:'Start a project',href:'/book-call'}]},
    {title:'Company',links:[{label:'Industries',href:'/#industries'},{label:'Privacy',href:'/privacy'},{label:'Terms',href:'/terms'}]}
  ]}
};
async function getSetting(key,defaults){const row=await Setting.findOne({key}).lean();return row?deepMerge(defaults,row.value||{}):structuredClone(defaults)}
async function setSetting(key,value){const row=await Setting.findOneAndUpdate({key},{$set:{value}},{upsert:true,new:true});return row.value}
function deepMerge(base,extra){
  if(Array.isArray(base))return Array.isArray(extra)?structuredClone(extra):structuredClone(base);
  if(!base||typeof base!=='object')return extra===undefined?base:extra;
  const incoming=extra&&typeof extra==='object'&&!Array.isArray(extra)?extra:{};
  const out={};
  for(const key of new Set([...Object.keys(base),...Object.keys(incoming)])){
    const b=base[key],e=incoming[key];
    if(e===undefined)out[key]=structuredClone(b);
    else if(b&&e&&typeof b==='object'&&typeof e==='object'&&!Array.isArray(b)&&!Array.isArray(e))out[key]=deepMerge(b,e);
    else out[key]=structuredClone(e);
  }
  return out;
}
function websiteContentWithDefaults(saved){
  // v2 mirrors the current public website. Older website-copy trees belonged to
  // the previous frontend and are intentionally not allowed to reshape v235.
  const source=Number(saved?.schemaVersion||0)>=2?saved:{};
  const merged=deepMerge(defaultWebsiteContent,source);
  // Any homepage headline can use [gradient]...[/gradient]. The API stores
  // a plain title plus an accent string so existing frontends remain compatible.
  for(const key of Object.keys(merged.home||{})){
    const section=merged.home?.[key];
    if(!section||typeof section!=='object')continue;
    const sectionSource=source?.home?.[key];
    if(sectionSource?.title&&/\[gradient\]/i.test(String(sectionSource.title))){
      const parsed=parseGradientHeadline(sectionSource.title);
      section.title=parsed.title;
      section.accent=parsed.accent;
    }else if(sectionSource&&sectionSource.accent===undefined&&sectionSource.title&&defaultWebsiteContent.home?.[key]?.title&&sectionSource.title!==defaultWebsiteContent.home[key].title){
      section.accent='';
    }
  }
  return merged;
}
const cleanText=(v,max=6000)=>String(v??'').replace(/[<>\u0000-\u001f]/g,' ').trim().slice(0,max);
const cleanEmail=v=>cleanText(v,240).toLowerCase();
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const slugify=v=>String(v||'').toLowerCase().trim().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90);
const listify=v=>Array.isArray(v)?v.map(x=>cleanText(x,100)).filter(Boolean):String(v||'').split(',').map(x=>cleanText(x,100)).filter(Boolean);
function cleanUrl(v){try{const u=new URL(String(v||''));return['http:','https:'].includes(u.protocol)?u.toString():''}catch{return''}}
function parseGradientHeadline(value=''){
  const raw=String(value??'');
  const matches=[...raw.matchAll(/\[gradient\]([\s\S]*?)\[\/gradient\]/gi)];
  const gradientText=matches.map(m=>m[1].trim()).filter(Boolean).join(' ');
  const title=raw.replace(/\[gradient\]([\s\S]*?)\[\/gradient\]/gi,'$1').replace(/\s+/g,' ').trim();
  return {title:cleanText(title,500),accent:cleanText(gradientText,260)};
}
function normalizeHeadlineObject(obj,key='title',accentKey='accent'){
  if(!obj||typeof obj!=='object'||obj[key]===undefined)return obj;
  const parsed=parseGradientHeadline(obj[key]);
  obj[key]=parsed.title;
  if(parsed.accent)obj[accentKey]=parsed.accent;
  else if(obj[accentKey]!==undefined)obj[accentKey]=cleanText(obj[accentKey],260);
  return obj;
}
function sanitizeHtml(html=''){return String(html).slice(0,120000).replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/javascript\s*:/gi,'').replace(/data\s*:\s*text\/html/gi,'')}
function serialize(doc){if(!doc)return doc;const x=doc.toObject?doc.toObject():{...doc};delete x._id;delete x.__v;return x}
async function audit(action,entity,entityId,meta={}){await Audit.create({action,entity,entityId,meta})}
function contentKind(key){return{jobs:'job',featured:'featured',services:'service',insights:'insight',testimonials:'testimonial'}[key]||key}
async function publicList(key){
  const now=new Date();
  const rows=await Content.find({
    kind:contentKind(key),
    archived:{$ne:true},
    $or:[
      {status:'published'},
      {status:'scheduled',publishAt:{$lte:now}},
      {status:{$exists:false},published:{$ne:false}}
    ]
  }).sort({order:1,featured:-1,updatedAt:-1}).lean();
  return rows.map(serialize);
}
function canPreview(req){try{return['Admin','Editor'].includes(jwt.verify(String(req.query.preview||''),JWT_SECRET)?.role)}catch{return false}}

const uploadMem=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024}});
const resumeUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024},fileFilter:(req,file,cb)=>cb(null,['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.mimetype))});
function uploadCloud(buffer,opts){return new Promise((resolve,reject)=>{const stream=cloudinary.uploader.upload_stream(opts,(e,r)=>e?reject(e):resolve(r));stream.end(buffer)})}

const buckets=new Map();function limiter(key,max,windowMs){return(req,res,next)=>{const id=`${key}:${req.ip}`,now=Date.now();let b=buckets.get(id);if(!b||b.reset<now)b={count:0,reset:now+windowMs};b.count++;buckets.set(id,b);if(b.count>max)return res.status(429).json({error:'Too many requests. Please try again shortly.'});next()}}
const publicLimit=limiter('public',20,10*60*1000),loginLimit=limiter('login',10,15*60*1000);

function partsInZone(date,timeZone){const fmt=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});return Object.fromEntries(fmt.formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]))}
function zonedToUtc(dateKey,time,timeZone){const[y,m,d]=dateKey.split('-').map(Number),[hh,mm]=time.split(':').map(Number);let guess=Date.UTC(y,m-1,d,hh,mm,0);for(let i=0;i<2;i++){const p=partsInZone(new Date(guess),timeZone),shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);guess-=shown-Date.UTC(y,m-1,d,hh,mm,0)}return new Date(guess)}
function localDateKey(date,timeZone){const p=partsInZone(date,timeZone);return`${p.year}-${p.month}-${p.day}`}
function addDaysKey(key,n){const[y,m,d]=key.split('-').map(Number),x=new Date(Date.UTC(y,m-1,d+n,12));return`${x.getUTCFullYear()}-${String(x.getUTCMonth()+1).padStart(2,'0')}-${String(x.getUTCDate()).padStart(2,'0')}`}
function overlap(aStart,aEnd,bStart,bEnd){return new Date(aStart)<new Date(bEnd)&&new Date(aEnd)>new Date(bStart)}
function timeLabel(date,zone){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,hour:'numeric',minute:'2-digit',hour12:true}).format(date)}
function bookingManageUrl(row){return `${(process.env.PUBLIC_SITE_URL||'https://xynysys.com').replace(/\/$/,'')}/manage-booking?token=${encodeURIComponent(row.manageToken)}`}
function formatBookingDate(date,zone='America/Toronto'){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,dateStyle:'full',timeStyle:'short'}).format(new Date(date))}
function escapeHtml(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function safeEmailUrl(value=''){try{const u=new URL(String(value));return ['http:','https:'].includes(u.protocol)?u.toString():''}catch{return ''}}
function emailButton(label,url,{light=false}={}){
 url=safeEmailUrl(url);
 if(!url)return'';
 const bg=light?'#ffffff':'#050505',fg=light?'#050505':'#ffffff',border=light?'#1a1a1a':'#050505';
 return `<a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 18px;margin:6px 8px 6px 0;background:${bg};color:${fg};text-decoration:none;border-radius:10px;border:1px solid ${border};font-weight:700;font-size:14px;line-height:1.2">${escapeHtml(label)}</a>`
}
function emailParagraph(text){return `<p style="margin:0 0 20px;color:#555555;font-size:15px;line-height:1.65">${escapeHtml(text)}</p>`}
function emailShell({eyebrow='XYNYSYS CORPORATION',title,preheader='',body,footer='This is an automated message from Xynysys Corporation.'}){
 const base=(process.env.PUBLIC_SITE_URL||'https://xynysys.com').replace(/\/$/,'');
 // Use the CMS-hosted brand asset. This avoids Gmail treating CID images as
 // regular attachments and gives every email one consistent logo source.
 const logo=emailLogoUrl();
 return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
<style>
:root{color-scheme:light only;supported-color-schemes:light}
u + .body .xyn-card{background:#ffffff!important}
u + .body .xyn-main{color:#080808!important}
[data-ogsc] .xyn-card{background:#ffffff!important}
[data-ogsc] .xyn-main{color:#080808!important}
</style>
</head>
<body class="body" style="margin:0;padding:0;background:#efefef!important;font-family:Arial,Helvetica,sans-serif;color:#111111">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#efefef" style="width:100%;background:#efefef!important;padding:30px 12px">
<tr><td align="center">
<table class="xyn-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:640px;background:#ffffff!important;border:1px solid #dedede;border-radius:18px;overflow:hidden">
<tr><td bgcolor="#050505" style="background:#050505!important;padding:0">
<img src="${escapeHtml(logo)}" width="640" alt="Xynysys Corporation" style="display:block;width:100%;max-width:640px;height:auto;border:0;background:#050505;color:#ffffff;font-size:16px;font-weight:700">
</td></tr>
<tr><td class="xyn-main" bgcolor="#ffffff" style="padding:34px 30px 28px;background:#ffffff!important;color:#080808!important">
<div style="font-size:11px;letter-spacing:.14em;font-weight:800;color:#6d5dfc;margin-bottom:10px">${escapeHtml(eyebrow)}</div>
<h1 style="margin:0 0 18px;font-size:28px;line-height:1.18;letter-spacing:-.02em;color:#080808!important">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td bgcolor="#fafafa" style="padding:20px 30px;background:#fafafa!important;border-top:1px solid #ececec;color:#777777!important;font-size:12px;line-height:1.55">
${escapeHtml(footer)}<br><a href="${escapeHtml(base)}" style="color:#555555!important;text-decoration:underline">xynysys.com</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`
}
function emailDetail(label,value){return `<tr><td style="padding:9px 0;color:#777777!important;font-size:13px;width:145px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:9px 0;color:#111111!important;font-size:14px;font-weight:700;vertical-align:top">${escapeHtml(value||'—')}</td></tr>`}
function themedEmail({eyebrow,title,preheader='',message='',body='',footer}){
 return emailShell({eyebrow,title,preheader,footer,body:body||emailParagraph(message)})
}
function applicationStatusLabel(value='new'){
 const labels={new:'Application received',reviewing:'Under review',assessment:'Assessment stage',interview:'Interview stage',shortlisted:'Shortlisted',rejected:'Application update',hired:'Offer / selected',withdrawn:'Withdrawn'};
 return labels[value]||String(value||'Application update').replace(/[-_]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
}
function applicationStatusMessage(row){
 const first=String(row.name||'there').trim().split(/\s+/)[0]||'there';
 const messages={
  new:`Hi ${first}, we received your application and it is now in our hiring queue.`,
  reviewing:`Hi ${first}, your application is currently being reviewed by the Xynysys team.`,
  assessment:`Hi ${first}, your application has moved to the assessment stage.`,
  interview:`Hi ${first}, your application has moved to the interview stage.`,
  shortlisted:`Hi ${first}, you have been shortlisted for the next stage of our hiring process.`,
  rejected:`Hi ${first}, thank you for the time you invested in your application. We will not be moving forward with this application at this time.`,
  hired:`Hi ${first}, we are pleased to let you know that your application has progressed to our final selection stage.`,
  withdrawn:`Hi ${first}, your application has been marked as withdrawn.`
 };
 return messages[row.status]||`Hi ${first}, there is an update to your Xynysys application.`;
}
async function sendApplicationUpdate(row,{subject}={}){
 const assessment=safeEmailUrl(row.assessmentLink),meeting=safeEmailUrl(row.meetingLink);
 const custom=cleanText(row.updateMessage||'',4000);
 const body=`${emailParagraph(applicationStatusMessage(row))}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e7e7;border-bottom:1px solid #e7e7e7;margin:0 0 22px">${emailDetail('Role',row.jobTitle||'Open application')}${emailDetail('Status',applicationStatusLabel(row.status))}</table>${custom?`<div style="margin:0 0 20px;padding:16px 18px;background:#f7f7f7;border:1px solid #e7e7e7;border-radius:12px;color:#333333;font-size:14px;line-height:1.65">${escapeHtml(custom).replace(/\n/g,'<br>')}</div>`:''}<div style="margin-top:8px">${assessment?emailButton('Open assessment',assessment):''}${meeting?emailButton('Join online meeting',meeting,{light:true}):''}</div>${assessment||meeting?'<p style="margin:18px 0 0;color:#777777!important;font-size:13px;line-height:1.6">Use the links above for the next step in your application. If a link does not open, reply to this email and our team will assist you.</p>':''}`;
 const result=await sendEmail({to:row.email,subject:subject||`Xynysys application update — ${applicationStatusLabel(row.status)}`,html:emailShell({eyebrow:'CAREERS',title:applicationStatusLabel(row.status),preheader:`Application update for ${row.jobTitle||'Xynysys'}`,body})});
 if(result.ok){row.lastEmailSentAt=new Date();await row.save().catch(()=>{})}
 return result;
}

async function sendBookingConfirmation(row,{subject='Your Xynysys discovery call details'}={}){
  const s=await getSetting('booking',defaultBooking),manage=bookingManageUrl(row),when=formatBookingDate(row.start,s.timezone);
  const meetingType={online:'Online meeting',phone:'Phone call','in-person':'In-person meeting'}[row.meetingType]||row.meetingType||'Online meeting';
  const location=row.meetingType==='phone'?(row.phone||'We will call the number provided'):row.meetingType==='in-person'?(row.location||'Location will be provided'):row.meetingLink||'';
  const join=row.meetingType==='online'?safeEmailUrl(row.meetingLink):'';
  const body=`${emailParagraph(`Hi ${row.name||'there'}, your discovery call details are below.`)}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e7e7;border-bottom:1px solid #e7e7e7;margin:0 0 22px">${emailDetail('Date & time',`${when} (${s.timezone})`)}${emailDetail('Meeting type',meetingType)}${location?emailDetail('Location',location):''}${emailDetail('Status',String(row.status||'confirmed').replace(/-/g,' '))}</table><div style="margin-top:8px">${join?emailButton('Join meeting',join):''}${emailButton('Manage / reschedule',manage,{light:true})}</div><p style="margin:20px 0 0;color:#777777!important;font-size:13px;line-height:1.6">Use the secure manage link to reschedule or cancel your booking at any time.</p>`;
  const html=emailShell({eyebrow:'DISCOVERY CALL',title:'Your Xynysys booking',preheader:`Discovery call on ${when}`,body});
  const result=await sendEmail({to:row.email,subject,html});
  if(result.ok){row.lastConfirmationSentAt=new Date();await row.save().catch(()=>{})}
  return result;
}

async function availability(dateKey,exclude=''){const s=await getSetting('booking',defaultBooking);if(!/^\d{4}-\d{2}-\d{2}$/.test(dateKey))throw new Error('Invalid date');const today=localDateKey(new Date(),s.timezone),max=addDaysKey(today,s.bookingWindowDays);if(dateKey<today||dateKey>max||(s.holidays||[]).includes(dateKey))return[];const weekday=new Date(`${dateKey}T12:00:00Z`).getUTCDay();if(!(s.workingDays||[]).map(Number).includes(weekday))return[];const open=zonedToUtc(dateKey,s.startTime,s.timezone),close=zonedToUtc(dateKey,s.endTime,s.timezone),bookings=await Booking.find({status:{$ne:'cancelled'},id:{$ne:exclude}}).lean(),blocks=await BookingBlock.find({}).lean(),notice=Date.now()+Number(s.minimumNoticeHours||0)*3600000,out=[];let cursor=new Date(open);const duration=Math.max(15,Number(s.durationMinutes)||30),buffer=Math.max(0,Number(s.bufferMinutes)||0);while(cursor.getTime()+duration*60000<=close.getTime()){const end=new Date(cursor.getTime()+duration*60000),bs=new Date(cursor.getTime()-buffer*60000),be=new Date(end.getTime()+buffer*60000),conflict=bookings.some(x=>overlap(bs,be,x.start,x.end))||blocks.some(x=>overlap(bs,be,x.start,x.end));if(cursor.getTime()>=notice&&!conflict)out.push({start:cursor.toISOString(),end:end.toISOString(),label:timeLabel(cursor,s.timezone)});cursor=end}return out}

app.get('/api/health',(req,res)=>res.json({ok:true,service:'xynysys-cms-api'}));
app.get('/api/site-settings',async(req,res)=>{const x=await getSetting('site',defaultSite);normalizeHeadlineObject(x.welcome);res.json(x)});
app.get('/api/site-content',async(req,res)=>{const row=await Setting.findOne({key:'website-content'}).lean();res.json(websiteContentWithDefaults(row?.value||{}))});
app.get('/api/taxonomy',async(req,res)=>res.json(await getSetting('taxonomy',{industries:[],technologies:[],categories:[],authors:[],tags:[]})));
for(const[key,pathName]of[['jobs','jobs'],['services','services'],['featured','featured'],['featured','projects'],['insights','insights']]){
 app.get(`/api/${pathName}`,async(req,res)=>{let rows=await publicList(key);if(key==='insights'&&Number(req.query.limit)>0)rows=rows.slice(0,Number(req.query.limit));res.json(rows)});
 if(pathName!=='featured')app.get(`/api/${pathName}/:slug`,async(req,res)=>{const q={kind:contentKind(key),$or:[{slug:req.params.slug},{id:req.params.slug}]};if(!canPreview(req)){
  q.archived={$ne:true};
  q.$and=[{$or:[
    {status:'published'},
    {status:'scheduled',publishAt:{$lte:new Date()}},
    {status:{$exists:false},published:{$ne:false}}
  ]}];
}const row=await Content.findOne(q).lean();row?res.json(serialize(row)):res.sendStatus(404)});
}
app.get('/api/testimonials',async(req,res)=>res.json(await publicList('testimonials')));
app.get('/api/booking/settings',async(req,res)=>{const s=await getSetting('booking',defaultBooking);if(/\[gradient\]/i.test(String(s.title||''))){const parsed=parseGradientHeadline(s.title);s.title=parsed.title;s.titleAccent=parsed.accent}const today=localDateKey(new Date(),s.timezone),days=s.workingDays.map(Number),label=days.length===7?'every day':days.map(i=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]).join(', ');res.json({enabled:s.enabled,ctaLabel:s.ctaLabel,title:s.title,titleAccent:s.titleAccent||'',accent:s.titleAccent||'',subtitle:s.subtitle,successMessage:s.successMessage,durationMinutes:s.durationMinutes,timezone:s.timezone,workingDays:days,today,maxDate:addDaysKey(today,s.bookingWindowDays),hoursLabel:`${s.startTime}–${s.endTime} · ${label}`})});
app.get('/api/booking/availability',async(req,res)=>{try{res.set('Cache-Control','no-store');res.json({date:req.query.date,timezone:(await getSetting('booking',defaultBooking)).timezone,generatedAt:new Date().toISOString(),slots:await availability(String(req.query.date||''),String(req.query.exclude||''))})}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/booking',publicLimit,async(req,res)=>{const name=cleanText(req.body.name,120),email=cleanEmail(req.body.email),phone=cleanText(req.body.phone,80),start=String(req.body.start||'');if(!name||!validEmail(email)||phone.replace(/\D/g,'').length<7||!start)return res.status(400).json({error:'Name, valid email, phone and time are required.'});const s=await getSetting('booking',defaultBooking);if(!s.enabled)return res.status(404).json({error:'Online booking is unavailable.'});const slots=await availability(localDateKey(new Date(start),s.timezone));const slot=slots.find(x=>x.start===start);if(!slot)return res.status(409).json({error:'That time is no longer available.'});const row=await Booking.create({name,email,company:cleanText(req.body.company,160),phone,notes:cleanText(req.body.notes,3000),start:slot.start,end:slot.end,meetingType:'online'});await Promise.allSettled([sendBookingConfirmation(row,{subject:'Your Xynysys discovery call is booked'}),sendEmail({to:process.env.NOTIFY_EMAIL||'support@xynysys.com',subject:`New discovery call — ${name}`,html:emailShell({eyebrow:'NEW BOOKING',title:'New discovery call booked',preheader:`${name} booked a discovery call`,body:`<p style="margin:0 0 18px;color:#555;font-size:15px;line-height:1.6">A new discovery call was booked through the public website.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e7e7;border-bottom:1px solid #e7e7e7;margin-bottom:20px">${emailDetail('Customer',name)}${emailDetail('Email',email)}${emailDetail('Phone',phone)}${emailDetail('Date & time',formatBookingDate(row.start,s.timezone))}${row.notes?emailDetail('Notes',row.notes):''}</table>${emailButton('Open CMS',process.env.CMS_ORIGIN||'',{light:true})}`})})]);await audit('create','booking',row.id,{email});res.status(201).json({ok:true,id:row.id,message:s.successMessage})});
app.get('/api/booking/manage/:token',async(req,res)=>{const x=await Booking.findOne({manageToken:req.params.token}).lean();x?res.json({id:x.id,name:x.name,email:x.email,phone:x.phone,start:x.start,end:x.end,status:x.status,meetingType:x.meetingType,meetingLink:x.meetingLink,location:x.location}):res.sendStatus(404)});
app.delete('/api/booking/manage/:token',publicLimit,async(req,res)=>{const x=await Booking.findOneAndUpdate({manageToken:req.params.token,status:{$ne:'cancelled'}},{$set:{status:'cancelled'}},{new:true});if(!x){const exists=await Booking.exists({manageToken:req.params.token});return exists?res.json({ok:true}):res.sendStatus(404)}await sendEmail({to:x.email,subject:'Your Xynysys discovery call was cancelled',html:emailShell({eyebrow:'BOOKING UPDATE',title:'Your discovery call was cancelled',preheader:'Your Xynysys discovery call has been cancelled.',body:`<p style="margin:0 0 22px;color:#555;font-size:15px;line-height:1.65">Your Xynysys discovery call has been cancelled. If you would like to choose another time, you can book again below.</p>${emailButton('Book another time',(process.env.PUBLIC_SITE_URL||'https://xynysys.com')+'/book-call',{light:true})}`})});await audit('cancel','booking',x.id,{source:'public'});res.json({ok:true})});
app.put('/api/booking/manage/:token',publicLimit,async(req,res)=>{const x=await Booking.findOne({manageToken:req.params.token});if(!x)return res.sendStatus(404);const s=await getSetting('booking',defaultBooking),start=new Date(req.body.start);if(Number.isNaN(start.getTime()))return res.status(400).json({error:'Invalid time.'});const slots=await availability(localDateKey(start,s.timezone),x.id),slot=slots.find(y=>y.start===req.body.start);if(!slot)return res.status(409).json({error:'That time is unavailable.'});x.start=slot.start;x.end=slot.end;await x.save();await sendBookingConfirmation(x,{subject:'Your Xynysys discovery call was rescheduled'});await audit('reschedule','booking',x.id,{source:'public'});res.json({ok:true,start:x.start,end:x.end})});
app.post('/api/contact',publicLimit,async(req,res)=>{const name=cleanText(req.body.name,120),email=cleanEmail(req.body.email);if(!name||!validEmail(email))return res.status(400).json({error:'Name and valid email are required.'});const row=await Lead.create({name,email,company:cleanText(req.body.company,160),phone:cleanText(req.body.phone,80),service:cleanText(req.body.service,120),message:cleanText(req.body.message||req.body.brief||req.body.notes,6000),source:cleanText(req.body.source||'contact',80)});await sendEmail({to:process.env.NOTIFY_EMAIL||'support@xynysys.com',subject:`New Xynysys lead — ${name}`,html:themedEmail({eyebrow:'NEW WEBSITE LEAD',title:'A new enquiry arrived',preheader:`New lead from ${name}`,body:`${emailParagraph(`${name} submitted a new website enquiry.`)}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e7e7;border-bottom:1px solid #e7e7e7;margin:0 0 22px">${emailDetail('Name',name)}${emailDetail('Email',email)}${row.company?emailDetail('Company',row.company):''}${row.phone?emailDetail('Phone',row.phone):''}${row.service?emailDetail('Service',row.service):''}</table>${row.message?`<div style="padding:16px 18px;background:#f6f6f6;border:1px solid #e8e8e8;border-radius:12px;color:#333333;font-size:14px;line-height:1.6">${escapeHtml(row.message)}</div>`:''}`})});await audit('create','lead',row.id,{source:row.source});res.status(201).json({ok:true})});
app.post('/api/newsletter',publicLimit,async(req,res)=>{const email=cleanEmail(req.body.email);if(!validEmail(email))return res.status(400).json({error:'Valid email required.'});await Subscriber.updateOne({email},{$setOnInsert:{id:crypto.randomUUID(),email}},{upsert:true});res.json({ok:true})});
app.post('/api/analytics/pageview',async(req,res)=>{const path=cleanText(req.body.path,500);if(!path||!path.startsWith('/'))return res.status(204).end();await Analytics.create({type:'pageview',path,referrer:cleanText(req.body.referrer,600),screen:cleanText(req.body.screen,40)});res.status(204).end()});
app.post('/api/analytics/event',async(req,res)=>{await Analytics.create({type:'event',name:cleanText(req.body.name,120),path:cleanText(req.body.path,500)});res.status(204).end()});
app.post('/api/applications',publicLimit,resumeUpload.single('resume'),async(req,res)=>{const name=cleanText(req.body.name,120),email=cleanEmail(req.body.email);if(!name||!validEmail(email))return res.status(400).json({error:'Name and valid email are required.'});let resume=null;if(req.file){if(!cloudinaryReady())return res.status(503).json({error:'Résumé storage is not configured.'});const r=await uploadCloud(req.file.buffer,{resource_type:'raw',type:'authenticated',folder:'xynysys/job-applications/resumes',use_filename:true,unique_filename:true,filename_override:req.file.originalname});resume={publicId:r.public_id,assetId:r.asset_id||'',format:r.format||path.extname(req.file.originalname).slice(1),originalName:req.file.originalname}}const job=await Content.findOne({kind:'job',id:req.body.jobId}).lean();const row=await Application.create({name,email,phone:cleanText(req.body.phone,80),linkedin:cleanText(req.body.linkedin,400),portfolio:cleanText(req.body.portfolio,400),coverNote:cleanText(req.body.coverNote,6000),jobId:req.body.jobId||'',jobTitle:job?.title||'Open application',resume,hasResume:!!resume});await Promise.allSettled([
sendApplicationUpdate(row,{subject:'Xynysys received your application'}),
sendEmail({to:process.env.NOTIFY_EMAIL||'support@xynysys.com',subject:`New application — ${name}`,html:themedEmail({eyebrow:'NEW APPLICATION',title:'A candidate applied',preheader:`${name} applied for ${row.jobTitle}`,body:`${emailParagraph(`${name} submitted an application.`)}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e7e7e7;border-bottom:1px solid #e7e7e7">${emailDetail('Candidate',name)}${emailDetail('Email',email)}${emailDetail('Role',row.jobTitle)}${row.phone?emailDetail('Phone',row.phone):''}</table>`})})
]);await audit('create','application',row.id,{jobTitle:row.jobTitle});res.status(201).json({ok:true})});

app.post('/api/admin/login',loginLimit,async(req,res)=>{
  const email=cleanEmail(req.body.email),password=String(req.body.password||'');
  const employee=await Employee.findOne({email});
  if(!employee||!employee.active||!verifyPassword(password,employee.passwordHash)){
    return res.status(401).json({error:'Invalid credentials'});
  }
  employee.lastLoginAt=new Date();await employee.save();
  await audit('login','employee',employee.id,{email:employee.email,role:employee.role});
  const user=publicEmployee(employee);
  res.json({token:jwt.sign({sub:employee.id,role:employee.role,email:employee.email},JWT_SECRET,{expiresIn:'8h'}),user});
});
async function auth(req,res,next){
  try{
    const raw=(req.headers.authorization||'').replace(/^Bearer\s+/,'');
    const decoded=jwt.verify(raw,JWT_SECRET);
    const employee=await Employee.findOne({id:decoded.sub,active:true});
    if(!employee)return res.status(401).json({error:'Account is inactive or unavailable'});
    req.admin=publicEmployee(employee);
    next();
  }catch{return res.status(401).json({error:'Unauthorized'})}
}
// Public, cacheable email-brand endpoint. Email clients fetch this directly
// through their image proxies, so it must stay outside admin authentication.
app.get('/email-assets/xynysys-logo.png',(req,res)=>{
  if(!fs.existsSync(emailLogoPath))return res.sendStatus(404);
  res.set({'Content-Type':'image/png','Cache-Control':'public, max-age=86400, immutable','X-Content-Type-Options':'nosniff'});
  res.sendFile(emailLogoPath);
});

app.use('/api/admin',auth);

// Role-based access control.
// Admin: full CMS access.
// Editor: website content, media and taxonomy; dashboard/analytics for context.
// Viewer: read-only content and business records; no configuration/security access.
const RBAC={
  Admin:{
    read:['*'],write:['*']
  },
  Editor:{
    read:['me','dashboard','search','content','site-content','taxonomy','media','analytics'],
    write:['content','site-content','taxonomy','media']
  },
  Viewer:{
    read:['me','dashboard','search','content','site-content','taxonomy','media','analytics'],
    write:[]
  }
};

function adminResource(req){
  const p=req.path;
  if(p==='/me')return'me';
  if(p.startsWith('/employees'))return'employees';
  if(p==='/dashboard')return'dashboard';
  if(p==='/search')return'search';
  if(p.startsWith('/site-content'))return'site-content';
  if(p.startsWith('/site-settings')||p.startsWith('/import/site'))return'site-settings';
  if(p.startsWith('/integrations'))return'integrations';
  if(p.startsWith('/export/')){
    const key=p.split('/')[2]||'';
    if(key==='bookings')return'bookings';
    if(['contacts','leads'].includes(key))return'leads';
    if(key==='applications')return'applications';
    if(key==='media')return'media';
    if(key==='taxonomy')return'taxonomy';
    if(['site','website-content'].includes(key))return'site-settings';
    return'content';
  }
  if(p.startsWith('/import/')){
    const key=p.split('/')[2]||'';
    if(key==='booking')return'bookings';
    if(key==='contacts'||key==='leads')return'leads';
    if(key==='applications')return'applications';
    if(key==='media')return'media';
    if(key==='taxonomy')return'taxonomy';
    if(['site','website-content'].includes(key))return'site-settings';
    return'content';
  }
  if(p.startsWith('/taxonomy'))return'taxonomy';
  if(p.startsWith('/media'))return'media';
  if(p.startsWith('/content-analytics'))return'analytics';
  if(p.startsWith('/audit'))return'audit';
  if(p.startsWith('/leads'))return'leads';
  if(p.startsWith('/applications'))return'applications';
  if(p.startsWith('/booking'))return'bookings';
  if(p.startsWith('/content/'))return'content';
  if(/^\/(jobs|featured|services|insights|testimonials)(\/|$)/.test(p))return'content';
  return'unknown';
}

app.use('/api/admin',(req,res,next)=>{
  const role=req.admin?.role;
  const policy=RBAC[role];
  if(!policy)return res.status(403).json({error:'Unknown CMS role'});
  const resource=adminResource(req);
  const mode=['GET','HEAD','OPTIONS'].includes(req.method)?'read':'write';
  const allowed=policy[mode]||[];
  if(allowed.includes('*')||allowed.includes(resource))return next();
  return res.status(403).json({
    error:`${role} role is not authorized to ${mode} ${resource}.`,
    code:'CMS_FORBIDDEN',
    role,
    resource
  });
});

app.get('/api/admin/me',(req,res)=>res.json(req.admin));
app.get('/api/admin/employees',async(req,res)=>{
  if(req.admin.role!=='Admin')return res.status(403).json({error:'Admin access required'});
  const rows=await Employee.find().sort({active:-1,name:1}).lean();
  res.json(rows.map(publicEmployee));
});
app.post('/api/admin/employees',async(req,res)=>{
  if(req.admin.role!=='Admin')return res.status(403).json({error:'Admin access required'});
  const name=cleanText(req.body.name,120),email=cleanEmail(req.body.email),password=String(req.body.password||''),role=String(req.body.role||'Viewer');
  if(!name||!validEmail(email))return res.status(400).json({error:'Name and valid email are required'});
  if(password.length<10)return res.status(400).json({error:'Password must be at least 10 characters'});
  if(!['Admin','Editor','Viewer'].includes(role))return res.status(400).json({error:'Invalid role'});
  if(await Employee.exists({email}))return res.status(409).json({error:'An employee with that email already exists'});
  const row=await Employee.create({name,email,passwordHash:hashPassword(password),role,active:true,createdBy:req.admin.id});
  await audit('create','employee',row.id,{email,role,by:req.admin.email});
  res.status(201).json(publicEmployee(row));
});
app.patch('/api/admin/employees/:id',async(req,res)=>{
  if(req.admin.role!=='Admin')return res.status(403).json({error:'Admin access required'});
  const row=await Employee.findOne({id:req.params.id});if(!row)return res.sendStatus(404);
  if(req.body.name!==undefined)row.name=cleanText(req.body.name,120);
  if(req.body.role!==undefined){
    const role=String(req.body.role);if(!['Admin','Editor','Viewer'].includes(role))return res.status(400).json({error:'Invalid role'});
    row.role=role;
  }
  if(req.body.active!==undefined){
    if(row.id===req.admin.id&&req.body.active===false)return res.status(400).json({error:'You cannot deactivate your own account'});
    row.active=Boolean(req.body.active);
  }
  await row.save();await audit('update','employee',row.id,{role:row.role,active:row.active,by:req.admin.email});
  res.json(publicEmployee(row));
});
app.post('/api/admin/employees/:id/reset-password',async(req,res)=>{
  if(req.admin.role!=='Admin')return res.status(403).json({error:'Admin access required'});
  const password=String(req.body.password||'');if(password.length<10)return res.status(400).json({error:'Password must be at least 10 characters'});
  const row=await Employee.findOne({id:req.params.id});if(!row)return res.sendStatus(404);
  row.passwordHash=hashPassword(password);await row.save();
  await audit('reset-password','employee',row.id,{by:req.admin.email});res.json({ok:true});
});

async function normalizeContent(key,input){
  const x={...input};
  if(x.title!==undefined)normalizeHeadlineObject(x,'title','accent');
  for(const f of['descriptionHtml','bodyHtml','faqHtml','challengeHtml','solutionHtml','architectureHtml','resultsHtml'])if(f in x)x[f]=sanitizeHtml(x[f]);
  for(const f of['technologies','deliverables','tags'])if(f in x)x[f]=listify(x[f]);
  for(const f of['url','imageUrl','ogImage'])if(f in x)x[f]=cleanUrl(x[f]);
  if(key==='services'&&'icon' in x)x.icon=cleanText(x.icon,80);
  for(const f of['summary','excerpt','outcome','outcomeMetric','outcomeLabel','category','industry','client','year','author','department','location','type','name','role','company','quote'])if(f in x)x[f]=cleanText(x[f],f==='quote'?3000:1000);
  x.kind=contentKind(key);
  x.id=cleanText(x.id,120)||crypto.randomUUID();
  if(key!=='testimonials')x.slug=slugify(x.slug||x.title)||crypto.randomUUID().slice(0,8);

  const allowedStatus=['draft','review','scheduled','published','archived'];
  x.status=allowedStatus.includes(String(x.status))?String(x.status):(x.published===false?'draft':'published');
  x.archived=x.status==='archived'||x.archived===true;
  x.published=x.status==='published';
  x.publishAt=x.publishAt?new Date(x.publishAt):null;
  x.order=Number.isFinite(Number(x.order))?Number(x.order):999;
  x.seoTitle=cleanText(x.seoTitle,90);
  x.seoDescription=cleanText(x.seoDescription,180);
  x.canonicalUrl=x.canonicalUrl?cleanUrl(x.canonicalUrl):'';
  x.noIndex=Boolean(x.noIndex);
  return x;
}
async function saveRevision(row,action='update'){
  if(!row)return;
  const snap=serialize(row);
  await Revision.create({contentId:row.id,kind:row.kind,snapshot:snap,action});
}
for(const key of['jobs','featured','services','insights','testimonials']){
  app.get(`/api/admin/${key}`,async(req,res)=>{
    const rows=await Content.find({kind:contentKind(key)}).sort({order:1,updatedAt:-1}).lean();
    res.json(rows.map(serialize));
  });

  app.post(`/api/admin/${key}`,async(req,res)=>{
    const row=await Content.create(await normalizeContent(key,req.body));
    await saveRevision(row,'create');
    await audit('create',key,row.id,{title:row.title,status:row.status});
    res.status(201).json(serialize(row));
  });

  app.put(`/api/admin/${key}/:id`,async(req,res)=>{
    const existing=await Content.findOne({kind:contentKind(key),id:req.params.id});
    if(!existing)return res.sendStatus(404);
    await saveRevision(existing,'before-update');
    const body=await normalizeContent(key,{...req.body,id:req.params.id});
    delete body._id;
    const row=await Content.findOneAndUpdate({kind:contentKind(key),id:req.params.id},{$set:body},{new:true});
    await saveRevision(row,'update');
    await audit('update',key,row.id,{title:row.title,status:row.status});
    res.json(serialize(row));
  });

  // Default delete remains recoverable (archive). Admins can explicitly request permanent deletion.
  app.delete(`/api/admin/${key}/:id`,async(req,res)=>{
    const existing=await Content.findOne({kind:contentKind(key),id:req.params.id});
    if(!existing)return res.sendStatus(404);
    const permanent=String(req.query.permanent||'').toLowerCase()==='true';
    if(permanent){
      if(req.admin?.role!=='Admin')return res.status(403).json({error:'Only an Admin can permanently delete content.'});
      await saveRevision(existing,'before-permanent-delete');
      await Content.deleteOne({_id:existing._id});
      await Revision.deleteMany({contentId:existing.id,kind:contentKind(key)});
      await audit('permanent-delete',key,existing.id,{title:existing.title});
      return res.json({ok:true,deleted:true});
    }
    await saveRevision(existing,'archive');
    existing.status='archived';existing.archived=true;existing.published=false;
    await existing.save();
    await audit('archive',key,existing.id,{title:existing.title});
    res.json({ok:true,archived:true});
  });

  app.get(`/api/admin/${key}/:id/revisions`,async(req,res)=>{
    const rows=await Revision.find({contentId:req.params.id,kind:contentKind(key)}).sort({at:-1}).limit(50).lean();
    res.json(rows.map(serialize));
  });

  app.post(`/api/admin/${key}/:id/revisions/:revisionId/restore`,async(req,res)=>{
    const revision=await Revision.findOne({id:req.params.revisionId,contentId:req.params.id,kind:contentKind(key)}).lean();
    if(!revision)return res.sendStatus(404);
    const current=await Content.findOne({kind:contentKind(key),id:req.params.id});
    if(current)await saveRevision(current,'before-restore');
    const snapshot={...revision.snapshot,id:req.params.id,kind:contentKind(key)};
    delete snapshot._id;delete snapshot.__v;delete snapshot.createdAt;delete snapshot.updatedAt;
    const row=await Content.findOneAndUpdate({kind:contentKind(key),id:req.params.id},{$set:snapshot},{new:true,upsert:true});
    await saveRevision(row,'restore');
    await audit('restore',key,row.id,{revisionId:revision.id});
    res.json(serialize(row));
  });
}


app.get('/api/admin/site-content',async(req,res)=>{
  const row=await Setting.findOne({key:'website-content'}).lean();
  res.json(websiteContentWithDefaults(row?.value||{}));
});
app.put('/api/admin/site-content',async(req,res)=>{
  const incoming=req.body&&typeof req.body==='object'?req.body:{};
  const next=websiteContentWithDefaults(incoming);
  const saved=await setSetting('website-content',next);
  await audit('update','site-content','website-content',{by:req.admin?.email});
  res.json(saved);
});

app.get('/api/admin/search',async(req,res)=>{
  const q=cleanText(req.query.q,120);
  if(q.length<2)return res.json([]);
  const rx=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
  const[content,leads,media]=await Promise.all([
    Content.find({$or:[{title:rx},{name:rx},{slug:rx},{summary:rx},{excerpt:rx}]}).limit(30).lean(),
    req.admin.role==='Admin'?Lead.find({$or:[{name:rx},{email:rx},{company:rx},{service:rx}]}).limit(15).lean():Promise.resolve([]),
    MediaAsset.find({archived:{$ne:true},$or:[{originalName:rx},{altText:rx},{tags:rx}]}).limit(20).lean()
  ]);
  res.json([
    ...content.map(x=>({type:'content',kind:x.kind,id:x.id,title:x.title||x.name,subtitle:x.slug||x.status})),
    ...leads.map(x=>({type:'lead',kind:'lead',id:x.id,title:x.name,subtitle:x.company||x.email})),
    ...media.map(x=>({type:'media',kind:'media',id:x.id,title:x.originalName||x.publicId,subtitle:x.altText||x.format,url:x.url}))
  ]);
});

app.post('/api/admin/content/bulk',async(req,res)=>{
  const ids=Array.isArray(req.body.ids)?req.body.ids.map(String):[];
  const action=String(req.body.action||'');
  if(!ids.length)return res.status(400).json({error:'Select at least one item.'});
  const allowed=['publish','review','draft','archive','restore','delete'];
  if(!allowed.includes(action))return res.status(400).json({error:'Invalid bulk action.'});
  if(action==='delete'){
    if(req.admin?.role!=='Admin')return res.status(403).json({error:'Only an Admin can permanently delete content.'});
    const rows=await Content.find({id:{$in:ids}}).lean();
    await Content.deleteMany({id:{$in:ids}});
    await Revision.deleteMany({contentId:{$in:ids}});
    await audit('bulk-permanent-delete','content','bulk',{ids,titles:rows.map(x=>x.title||x.name||x.id)});
    return res.json({ok:true,deleted:rows.length});
  }
  const status={publish:'published',review:'review',draft:'draft',archive:'archived',restore:'draft'}[action];
  const update={status,published:status==='published',archived:status==='archived'};
  await Content.updateMany({id:{$in:ids}},{$set:update});
  await audit('bulk-'+action,'content','bulk',{ids});
  res.json({ok:true,updated:ids.length});
});

app.post('/api/admin/content/reorder',async(req,res)=>{
  const items=Array.isArray(req.body.items)?req.body.items:[];
  for(const item of items)await Content.updateOne({id:String(item.id)},{$set:{order:Number(item.order)||0}});
  await audit('reorder','content','bulk',{count:items.length});
  res.json({ok:true});
});

app.get('/api/admin/taxonomy',async(req,res)=>{
  res.json(await getSetting('taxonomy',{industries:[],technologies:[],categories:[],authors:['Xynysys Corporation'],tags:[]}));
});
app.put('/api/admin/taxonomy',async(req,res)=>{
  const next={
    industries:listify(req.body.industries),
    technologies:listify(req.body.technologies),
    categories:listify(req.body.categories),
    authors:listify(req.body.authors),
    tags:listify(req.body.tags)
  };
  await setSetting('taxonomy',next);await audit('update','taxonomy','settings');
  res.json(next);
});

app.get('/api/admin/media-library',async(req,res)=>{
  const rows=await MediaAsset.find({archived:{$ne:true}}).sort({createdAt:-1}).limit(500).lean();
  res.json(rows.map(serialize));
});
app.put('/api/admin/media-library/:id',async(req,res)=>{
  const row=await MediaAsset.findOneAndUpdate({id:req.params.id},{$set:{altText:cleanText(req.body.altText,300),tags:listify(req.body.tags)}},{new:true});
  if(!row)return res.sendStatus(404);
  await audit('update','media',row.id,{publicId:row.publicId});res.json(serialize(row));
});
app.delete('/api/admin/media-library/:id',async(req,res)=>{
  const row=await MediaAsset.findOne({id:req.params.id});if(!row)return res.sendStatus(404);
  row.archived=true;await row.save();await audit('archive','media',row.id,{publicId:row.publicId});res.json({ok:true});
});

app.get('/api/admin/content-analytics',async(req,res)=>{
  const days=Math.min(90,Math.max(7,Number(req.query.days)||30));
  const since=new Date(Date.now()-days*86400000);
  const views=await Analytics.find({type:'pageview',at:{$gte:since}}).lean();
  const rows=await Content.find({archived:{$ne:true}}).lean();
  const result=rows.map(row=>{
    const pathPart=row.slug?`/${row.slug}`:'';
    const count=views.filter(v=>pathPart&&String(v.path||'').includes(pathPart)).length;
    return {id:row.id,kind:row.kind,title:row.title||row.name||'Untitled',slug:row.slug||'',views:count,status:row.status||'published'};
  }).sort((a,b)=>b.views-a.views);
  res.json(result);
});
app.get('/api/admin/dashboard',async(req,res)=>{
  const now=new Date();
  const range=String(req.query.range||'week');
  const metric=String(req.query.metric||'pageviews');
  const validRange=['week','7','30'].includes(range)?range:'week';
  const validMetric=['pageviews','leads','applications','bookings'].includes(metric)?metric:'pageviews';

  function startOfDay(d){const x=new Date(d);x.setHours(0,0,0,0);return x}
  function rangeStart(){
    if(validRange==='7')return startOfDay(new Date(now.getTime()-6*86400000));
    if(validRange==='30')return startOfDay(new Date(now.getTime()-29*86400000));
    const x=startOfDay(now),dow=(x.getDay()+6)%7;x.setDate(x.getDate()-dow);return x;
  }
  const bookingSettings=await getSetting('booking',defaultBooking);
  const reportingTimeZone=bookingSettings.timezone||'America/Toronto';
  const dayKey=(value)=>{
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:reportingTimeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
    const obj=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    return `${obj.year}-${obj.month}-${obj.day}`;
  };
  const shiftKey=(key,days)=>{const d=new Date(`${key}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)};
  const todayKey=dayKey(now),todayCalendar=new Date(`${todayKey}T12:00:00Z`);
  const weekElapsed=(todayCalendar.getUTCDay()+6)%7;
  const durationDays=validRange==='week'?weekElapsed+1:validRange==='7'?7:30;
  const currentKeys=Array.from({length:durationDays},(_,i)=>shiftKey(todayKey,i-(durationDays-1)));
  const previousKeys=Array.from({length:durationDays},(_,i)=>shiftKey(currentKeys[0],i-durationDays));
  const currentKeySet=new Set(currentKeys),previousKeySet=new Set(previousKeys);
  // Fetch enough history for both periods; bucketing below is timezone-aware.
  const compareStart=new Date(now.getTime()-(durationDays*2+2)*86400000);
  const compareEnd=new Date(now);

  const[leads,bookings,applications,views,content,auditRows,media]=await Promise.all([
    Lead.find().sort({createdAt:-1}).lean(),
    Booking.find().sort({createdAt:-1}).lean(),
    Application.find().sort({createdAt:-1}).lean(),
    Analytics.find({type:'pageview',at:{$gte:compareStart}}).lean(),
    Content.find().sort({updatedAt:-1}).lean(),
    Audit.find().sort({at:-1}).limit(20).lean(),
    MediaAsset.find({archived:{$ne:true}}).sort({createdAt:-1}).limit(20).lean()
  ]);

  const source={
    pageviews:views.map(x=>({at:new Date(x.at)})),
    leads:leads.map(x=>({at:new Date(x.createdAt)})),
    applications:applications.map(x=>({at:new Date(x.createdAt)})),
    bookings:bookings.map(x=>({at:new Date(x.createdAt)}))
  }[validMetric];
  const currentSource=source.filter(x=>currentKeySet.has(dayKey(x.at)));
  const previousSource=source.filter(x=>previousKeySet.has(dayKey(x.at)));

  const days=currentKeys.map(key=>({date:key,count:currentSource.filter(x=>dayKey(x.at)===key).length}));
  const pct=(recent,previous)=>previous?Math.round((recent-previous)/previous*100):(recent?100:0);
  const since7=new Date(now.getTime()-7*86400000),prior7=new Date(now.getTime()-14*86400000);
  const recentLead=leads.filter(x=>new Date(x.createdAt)>=since7).length,prevLead=leads.filter(x=>new Date(x.createdAt)>=prior7&&new Date(x.createdAt)<since7).length;
  const recentApp=applications.filter(x=>new Date(x.createdAt)>=since7).length,prevApp=applications.filter(x=>new Date(x.createdAt)>=prior7&&new Date(x.createdAt)<since7).length;
  const recentBooking=bookings.filter(x=>new Date(x.createdAt)>=since7).length,prevBooking=bookings.filter(x=>new Date(x.createdAt)>=prior7&&new Date(x.createdAt)<since7).length;

  const workflow=Object.fromEntries(['draft','review','scheduled','published','archived'].map(st=>[st,content.filter(x=>(x.status||(x.published===false?'draft':'published'))===st).length]));
  const healthIssues=content.filter(x=>x.status!=='archived').flatMap(x=>{
    const issues=[];
    if(!x.title&&!x.name)issues.push('Missing title');
    if(x.kind!=='testimonial'&&!x.slug)issues.push('Missing slug');
    if(['featured','insight'].includes(x.kind)&&!x.imageUrl)issues.push('Missing image');
    if(x.kind!=='testimonial'&&!x.seoTitle)issues.push('Missing SEO title');
    if(x.kind!=='testimonial'&&!x.seoDescription)issues.push('Missing SEO description');
    return issues.length?[{id:x.id,kind:x.kind,title:x.title||x.name||'Untitled',issues}]:[];
  });
  const totalChecks=Math.max(1,content.filter(x=>x.status!=='archived').length*5);
  const health=Math.max(0,Math.round(100-(healthIssues.reduce((n,x)=>n+x.issues.length,0)/totalChecks)*100));
  const published=content.filter(x=>(x.status||(x.published===false?'draft':'published'))==='published'&&x.archived!==true);
  const scheduled=content.filter(x=>x.status==='scheduled'&&x.publishAt).sort((a,b)=>new Date(a.publishAt)-new Date(b.publishAt));

  const labels={pageviews:'Page Views',leads:'Leads',applications:'Applications',bookings:'Bookings'};
  res.json({
    adminName:req.admin?.name||'Administrator',range:validRange,metric:validMetric,
    rangeLabel:validRange==='week'?'This week':validRange==='7'?'Last 7 days':'Last 30 days',
    chart:{label:labels[validMetric],series:days,total:currentSource.length,delta:pct(currentSource.length,previousSource.length)},
    counts:{
      totalLeads:leads.length,newLeads:leads.filter(x=>x.status==='new').length,applications:applications.length,
      activeBookings:bookings.filter(x=>x.status!=='cancelled'&&new Date(x.end)>now).length,publishedItems:published.length,
      publishedProjects:published.filter(x=>x.kind==='featured').length,publishedInsights:published.filter(x=>x.kind==='insight').length
    },
    deltas:{leads:pct(recentLead,prevLead),applications:pct(recentApp,prevApp),bookings:pct(recentBooking,prevBooking)},
    workflow,contentHealth:health,healthIssues:healthIssues.slice(0,8),
    recent:{leads:req.admin.role==='Admin'?leads.slice(0,5).map(serialize):[],bookings:req.admin.role==='Admin'?bookings.slice(0,5).map(serialize):[],applications:req.admin.role==='Admin'?applications.slice(0,5).map(x=>({...serialize(x),resume:undefined})):[],content:content.filter(x=>x.status!=='archived').slice(0,6).map(serialize),scheduled:scheduled.slice(0,5).map(serialize),media:media.slice(0,12).map(serialize),activity:req.admin.role==='Admin'?auditRows.map(serialize):[]}
  });
});
app.get('/api/admin/leads',async(req,res)=>res.json((await Lead.find().sort({createdAt:-1}).lean()).map(serialize)));
app.put('/api/admin/leads/:id',async(req,res)=>{const row=await Lead.findOneAndUpdate({id:req.params.id},{$set:{status:cleanText(req.body.status,40),estimatedValue:Number(req.body.estimatedValue||0),notes:Array.isArray(req.body.notes)?req.body.notes:[]}},{new:true});if(!row)return res.sendStatus(404);await audit('update','lead',row.id,{status:row.status});res.json(serialize(row))});
function adminApplication(row){const x=serialize(row);x.resumeName=x.resume?.originalName||'';x.hasResume=Boolean(x.hasResume||x.resume?.publicId||x.resume?.assetId||x.resumeName);delete x.resume;return x}
app.get('/api/admin/applications',async(req,res)=>res.json((await Application.find().sort({createdAt:-1}).lean()).map(adminApplication)));
app.get('/api/admin/applications/:id',async(req,res)=>{const row=await Application.findOne({id:req.params.id}).lean();row?res.json(adminApplication(row)):res.sendStatus(404)});
app.put('/api/admin/applications/:id',async(req,res)=>{
 const row=await Application.findOne({id:req.params.id});if(!row)return res.sendStatus(404);
 const previous=row.status||'new',status=cleanText(req.body.status||row.status||'new',40);
 row.status=status;row.assessmentLink=safeEmailUrl(req.body.assessmentLink||'');row.meetingLink=safeEmailUrl(req.body.meetingLink||'');row.updateMessage=cleanText(req.body.updateMessage||'',4000);
 const internalNote=cleanText(req.body.internalNote||'',3000);if(internalNote)row.notes.push({text:internalNote,at:new Date()});
 if(previous!==status)row.statusHistory.push({status,at:new Date(),by:req.admin.email});
 await row.save();
 const emailResult=await sendApplicationUpdate(row);
 await audit('update','application',row.id,{status:row.status,previousStatus:previous,emailSent:!!emailResult?.ok,by:req.admin.email});
 res.status(emailResult.ok?200:207).json({...adminApplication(row),emailResult});
});
app.post('/api/admin/applications/:id/send-update',async(req,res)=>{const row=await Application.findOne({id:req.params.id});if(!row)return res.sendStatus(404);const result=await sendApplicationUpdate(row);await audit('send-update','application',row.id,{ok:result.ok,by:req.admin.email});res.status(result.ok?200:502).json(result)});
async function resolveResumeAssetId(resume){
  if(resume?.assetId)return String(resume.assetId);
  const publicId=String(resume?.publicId||'').trim();
  if(!publicId)throw new Error('Résumé storage metadata is missing.');
  const tried=[];
  const candidates=[publicId];
  const ext=path.posix.extname(publicId);
  if(ext)candidates.push(publicId.slice(0,-ext.length));
  for(const id of [...new Set(candidates)]){
    for(const type of ['authenticated','private','upload']){
      try{
        const asset=await cloudinary.api.resource(id,{resource_type:'raw',type});
        if(asset?.asset_id)return String(asset.asset_id);
      }catch(e){tried.push(`${type}:${id} (${e?.http_code||e?.message||'not found'})`)}
    }
  }
  throw new Error(`Cloudinary asset could not be resolved. ${tried.slice(-3).join('; ')}`);
}
async function fetchResumeAsset(resume){
  if(!cloudinaryReady())throw new Error('Cloudinary is not configured on the CMS server.');
  const assetId=await resolveResumeAssetId(resume);
  const cfg=cloudinary.config();
  const timestamp=Math.floor(Date.now()/1000);
  const filename=String(resume?.originalName||`resume.${resume?.format||'pdf'}`).replace(/[\r\n"\\]/g,'_');
  const signedParams={asset_id:assetId,attachment:true,target_filename:filename,timestamp};
  const signature=cloudinary.utils.api_sign_request(signedParams,cfg.api_secret);
  const params=new URLSearchParams({asset_id:assetId,attachment:'true',target_filename:filename,timestamp:String(timestamp),api_key:String(cfg.api_key),signature});
  const endpoint=`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloud_name)}/asset/download?${params.toString()}`;
  const response=await fetch(endpoint,{method:'GET',redirect:'follow',headers:{Accept:'*/*'}});
  if(!response.ok){
    const detail=await response.text().catch(()=> '');
    throw new Error(`Cloudinary download API returned ${response.status}${detail?`: ${detail.slice(0,240)}`:''}`);
  }
  const buffer=Buffer.from(await response.arrayBuffer());
  if(!buffer.length)throw new Error('Cloudinary returned an empty résumé file.');
  return {buffer,contentType:response.headers.get('content-type')||({pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[String(resume?.format||'').toLowerCase()]||'application/octet-stream'),assetId};
}
app.get('/api/admin/applications/:id/resume-url',async(req,res)=>{
  const a=await Application.findOne({id:req.params.id}).lean();
  if(!a?.resume?.publicId)return res.status(404).json({error:'No résumé is attached to this application.'});
  // Kept for compatibility, but now points to the authenticated CMS proxy rather
  // than exposing a Cloudinary URL that can expire or be blocked by the browser.
  res.json({url:`/api/admin/applications/${encodeURIComponent(a.id)}/resume`,name:a.resume.originalName||`resume.${a.resume.format||'pdf'}`});
});
app.get('/api/admin/applications/:id/resume',async(req,res)=>{
  const a=await Application.findOne({id:req.params.id}).lean();
  if(!a?.resume?.publicId)return res.status(404).json({error:'No résumé is attached to this application.'});
  try{
    const file=await fetchResumeAsset(a.resume);
    const filename=(a.resume.originalName||`resume.${a.resume.format||'pdf'}`).replace(/[\r\n"\\]/g,'_');
    if(!a.resume.assetId&&file.assetId){await Application.updateOne({id:a.id},{$set:{'resume.assetId':file.assetId}}).catch(()=>{});}
    res.set({'Content-Type':file.contentType,'Content-Disposition':`attachment; filename="${filename}"`,'Cache-Control':'private, no-store','Content-Length':String(file.buffer.length)});
    res.send(file.buffer);
  }catch(e){console.error('[resume-download]',e);res.status(502).json({error:'Unable to download the résumé from secure storage. Please try again.',detail:production?undefined:e.message})}
});
app.get('/api/admin/bookings',async(req,res)=>res.json((await Booking.find().sort({start:-1}).lean()).map(serialize)));
app.get('/api/admin/booking-blocks',async(req,res)=>res.json((await BookingBlock.find().sort({start:-1}).lean()).map(serialize)));
app.get('/api/admin/booking-settings',async(req,res)=>res.json({...await getSetting('booking',defaultBooking),googleCalendarConfigured:false}));
app.put('/api/admin/booking-settings',async(req,res)=>{const s={...await getSetting('booking',defaultBooking),...req.body,durationMinutes:Number(req.body.durationMinutes)||30,bufferMinutes:Number(req.body.bufferMinutes)||0,bookingWindowDays:Number(req.body.bookingWindowDays)||30,minimumNoticeHours:Number(req.body.minimumNoticeHours)||0,workingDays:(req.body.workingDays||[]).map(Number),holidays:listify(req.body.holidays)};if(/\[gradient\]/i.test(String(s.title||''))){const parsed=parseGradientHeadline(s.title);s.title=parsed.title;s.titleAccent=parsed.accent}else{s.title=cleanText(s.title,500);s.titleAccent=cleanText(s.titleAccent,260)}await setSetting('booking',s);await audit('update','booking-settings','settings');res.json({...s,googleCalendarConfigured:false})});
app.post('/api/admin/booking-blocks',async(req,res)=>{const s=await getSetting('booking',defaultBooking),{date,startTime,endTime,label='Blocked meeting'}=req.body;if(!date||!startTime||!endTime)return res.status(400).json({error:'Date, start and end are required.'});const row=await BookingBlock.create({label:cleanText(label,160),start:zonedToUtc(date,startTime,s.timezone),end:zonedToUtc(date,endTime,s.timezone)});await audit('create','booking-block',row.id);res.status(201).json(serialize(row))});
app.delete('/api/admin/booking-blocks/:id',async(req,res)=>{await BookingBlock.deleteOne({id:req.params.id});await audit('delete','booking-block',req.params.id);res.json({ok:true})});
app.put('/api/admin/bookings/:id',async(req,res)=>{
  const row=await Booking.findOne({id:req.params.id});if(!row)return res.sendStatus(404);
  const previousStart=row.start?.toISOString(),previousLink=row.meetingLink,previousStatus=row.status;
  if(req.body.status!==undefined){const allowed=['pending','confirmed','completed','cancelled','no-show'];if(!allowed.includes(req.body.status))return res.status(400).json({error:'Invalid booking status.'});row.status=req.body.status}
  if(req.body.meetingType!==undefined){if(!['online','phone','in-person'].includes(req.body.meetingType))return res.status(400).json({error:'Invalid meeting type.'});row.meetingType=req.body.meetingType}
  if(req.body.meetingLink!==undefined)row.meetingLink=req.body.meetingLink?cleanUrl(req.body.meetingLink):'';
  if(req.body.location!==undefined)row.location=cleanText(req.body.location,500);
  if(req.body.start){const s=await getSetting('booking',defaultBooking),start=new Date(req.body.start);if(Number.isNaN(start.getTime()))return res.status(400).json({error:'Invalid start time.'});const slots=await availability(localDateKey(start,s.timezone),row.id),slot=slots.find(y=>y.start===start.toISOString()||y.start===req.body.start);if(!slot)return res.status(409).json({error:'That time is unavailable.'});row.start=new Date(slot.start);row.end=new Date(slot.end)}
  await row.save();
  const changed=previousStart!==row.start?.toISOString()||previousLink!==row.meetingLink||previousStatus!==row.status;
  let emailResult=null;if(req.body.sendConfirmation===true&&row.status!=='cancelled')emailResult=await sendBookingConfirmation(row,{subject:previousStart!==row.start?.toISOString()?'Your Xynysys discovery call was rescheduled':'Updated Xynysys discovery call details'});
  if(req.body.sendConfirmation===true&&row.status==='cancelled')emailResult=await sendEmail({to:row.email,subject:'Your Xynysys discovery call was cancelled',html:themedEmail({eyebrow:'DISCOVERY CALL',title:'Your booking was cancelled',preheader:'Your Xynysys discovery call has been cancelled',message:`Hi ${row.name||'there'}, your Xynysys discovery call has been cancelled. You can book another time whenever you are ready.`})});
  await audit('update','booking',row.id,{status:row.status,changed,emailSent:!!emailResult?.ok,by:req.admin.email});res.json({...serialize(row),emailResult})
});
app.post('/api/admin/bookings/:id/send-confirmation',async(req,res)=>{const row=await Booking.findOne({id:req.params.id});if(!row)return res.sendStatus(404);const result=await sendBookingConfirmation(row,{subject:'Your Xynysys discovery call details'});await audit('send-confirmation','booking',row.id,{ok:result.ok,by:req.admin.email});res.status(result.ok?200:502).json(result)});
app.get('/api/admin/site-settings',async(req,res)=>{const x=await getSetting('site',defaultSite);normalizeHeadlineObject(x.welcome);res.json(x)});
app.put('/api/admin/site-settings',async(req,res)=>{const current=await getSetting('site',defaultSite),next=deepMerge(current,req.body||{});normalizeHeadlineObject(next.welcome);await setSetting('site',next);await audit('update','site-settings','settings');res.json(next)});
app.get('/api/admin/audit',async(req,res)=>res.json((await Audit.find().sort({at:-1}).limit(500).lean()).map(serialize)));
app.post('/api/admin/media',uploadMem.single('image'),async(req,res)=>{
  if(!req.file)return res.status(400).json({error:'Image required.'});
  if(!cloudinaryReady())return res.status(503).json({error:'Cloudinary is not configured.'});
  const r=await uploadCloud(req.file.buffer,{resource_type:'image',folder:'xynysys/cms',transformation:[{quality:'auto',fetch_format:'auto'}]});
  const asset=await MediaAsset.create({
    publicId:r.public_id,url:r.secure_url,secureUrl:r.secure_url,resourceType:r.resource_type||'image',
    format:r.format||'',originalName:req.file.originalname,width:r.width,height:r.height,bytes:r.bytes||0
  });
  await audit('create','media',asset.id,{publicId:r.public_id});
  res.status(201).json(serialize(asset));
});

app.get('/api/admin/integrations',async(req,res)=>{
  let cloudinaryStatus={configured:cloudinaryReady(),ok:false,error:''};
  if(cloudinaryReady()){try{await cloudinary.api.ping();cloudinaryStatus.ok=true}catch(e){cloudinaryStatus.error=e.message||'Cloudinary ping failed'}}
  res.json({
    cloudinary:{...cloudinaryStatus,cloudName:cloudinary.config().cloud_name||''},
    resend:{configured:!!resend,from:process.env.MAIL_FROM||'Xynysys <support@xynysys.com>',notifyEmail:process.env.NOTIFY_EMAIL||'',note:resend?'API key is loaded. Sender domain/address must also be verified in Resend.':'RESEND_API_KEY is missing.'}
  });
});
app.post('/api/admin/integrations/resend/test',async(req,res)=>{const to=cleanEmail(req.body.to||req.admin.email);if(!validEmail(to))return res.status(400).json({error:'A valid test recipient is required.'});const result=await sendEmail({to,subject:'Xynysys CMS email test',html:themedEmail({eyebrow:'CMS DIAGNOSTICS',title:'Email delivery is working',preheader:'Resend is connected to Xynysys CMS',message:'Resend is connected to Xynysys CMS and the branded email template is rendering correctly.'})});await audit('test','resend','integration',{ok:result.ok,by:req.admin.email});res.status(result.ok?200:502).json(result)});

function csvEscape(v){if(v===null||v===undefined)return'';const x=typeof v==='object'?JSON.stringify(v):String(v);return /[",\n\r]/.test(x)?`"${x.replace(/"/g,'""')}"`:x}
function rowsToCsv(rows){const keys=[...new Set(rows.flatMap(x=>Object.keys(x).filter(k=>!['_id','__v','manageToken','passwordHash'].includes(k))))];return [keys.join(','),...rows.map(r=>keys.map(k=>csvEscape(r[k])).join(','))].join('\n')}
async function exportRows(key){if(key==='bookings')return (await Booking.find().sort({start:-1}).lean()).map(serialize);if(key==='contacts'||key==='leads')return (await Lead.find().sort({createdAt:-1}).lean()).map(serialize);if(key==='applications')return (await Application.find().sort({createdAt:-1}).lean()).map(x=>{const y=serialize(x);delete y.resume;return y});if(key==='media')return (await MediaAsset.find({archived:{$ne:true}}).sort({createdAt:-1}).lean()).map(serialize);if(key==='taxonomy')return [await getSetting('taxonomy',{industries:[],technologies:[],categories:[],authors:[],tags:[]})];if(key==='site')return [await getSetting('site',defaultSite)];if(key==='website-content'){const row=await Setting.findOne({key:'website-content'}).lean();return [websiteContentWithDefaults(row?.value||{})]}if(['jobs','featured','services','insights','testimonials'].includes(key))return (await Content.find({kind:contentKind(key)}).sort({order:1,updatedAt:-1}).lean()).map(serialize);return null}
app.get('/api/admin/export/:key',async(req,res)=>{const rows=await exportRows(req.params.key);if(!rows)return res.status(400).json({error:'Unsupported export type.'});const format=String(req.query.format||'json').toLowerCase();await audit('export',req.params.key,'bulk',{format,by:req.admin.email});if(format==='csv'){res.type('text/csv');res.set('Content-Disposition',`attachment; filename="xynysys-${req.params.key}.csv"`);return res.send(rowsToCsv(rows))}res.set('Content-Disposition',`attachment; filename="xynysys-${req.params.key}.json"`);res.json({exportedAt:new Date().toISOString(),type:req.params.key,data:rows})});

app.post('/api/admin/import/site',async(req,res)=>{if(!req.body?.data||Array.isArray(req.body.data))return res.status(400).json({error:'Site import expects an object.'});const next=deepMerge(await getSetting('site',defaultSite),req.body.data);normalizeHeadlineObject(next.welcome);await setSetting('site',next);await audit('import','site-settings','settings');res.json({ok:true,settings:next,mode:req.body.mode||'merge'})});
app.post('/api/admin/import/booking',async(req,res)=>{const raw=req.body?.data||{},mode=req.body?.mode==='replace'?'replace':'merge';let imported=0;if(mode==='replace'){await Booking.deleteMany({});await BookingBlock.deleteMany({})}if(Array.isArray(raw.bookings)){for(const x of raw.bookings){await Booking.updateOne({id:x.id||crypto.randomUUID()},{$set:{...x,id:x.id||crypto.randomUUID()}},{upsert:true});imported++}}if(Array.isArray(raw.blocks)){for(const x of raw.blocks){await BookingBlock.updateOne({id:x.id||crypto.randomUUID()},{$set:{...x,id:x.id||crypto.randomUUID()}},{upsert:true});imported++}}if(raw.settings)await setSetting('booking',deepMerge(await getSetting('booking',defaultBooking),raw.settings));await audit('import','booking','bulk',{mode,imported});res.json({ok:true,imported,mode})});
app.post('/api/admin/import/:key',async(req,res)=>{const key=req.params.key,allowed=['contacts','applications','jobs','featured','services','insights','testimonials'];if(!allowed.includes(key)||!Array.isArray(req.body?.data))return res.status(400).json({error:'Invalid import.'});const mode=req.body.mode==='replace'?'replace':'merge';if(key==='contacts'){if(mode==='replace')await Lead.deleteMany({});for(const x of req.body.data)await Lead.updateOne({id:x.id||crypto.randomUUID()},{$set:{...x,id:x.id||crypto.randomUUID()}},{upsert:true})}else if(key==='applications'){if(mode==='replace')await Application.deleteMany({});for(const x of req.body.data)await Application.updateOne({id:x.id||crypto.randomUUID()},{$set:{...x,id:x.id||crypto.randomUUID()}},{upsert:true})}else{if(mode==='replace')await Content.deleteMany({kind:contentKind(key)});for(const x of req.body.data){const row=await normalizeContent(key,x);await Content.updateOne({kind:row.kind,id:row.id},{$set:row},{upsert:true})}}await audit('import',key,'bulk',{mode,imported:req.body.data.length});res.json({ok:true,imported:req.body.data.length,mode})});

app.use((err,req,res,next)=>{console.error('[api]',err);if(String(err.message).includes('Origin not allowed'))return res.status(403).json({error:'Origin not allowed'});if(err.code===11000)return res.status(409).json({error:'A record with that slug or identifier already exists.'});res.status(500).json({error:production?'Unexpected server error':err.message})});

if(production){const dist=path.join(root,'dist');app.use(express.static(dist,{index:false,maxAge:'1h'}));app.get(/.*/,(req,res)=>res.sendFile(path.join(dist,'index.html')))}else{const{createServer}=await import('vite');const vite=await createServer({root,server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares)}

await mongoose.connect(MONGODB_URI,{serverSelectionTimeoutMS:15000,maxPoolSize:20,minPoolSize:1});
async function bootstrapAdmin(){
  const email=cleanEmail(process.env.ADMIN_EMAIL),password=String(process.env.ADMIN_PASSWORD||''),name=cleanText(process.env.ADMIN_NAME||'Administrator',120);
  if(!email||!password)return;
  const existing=await Employee.findOne({email});
  if(!existing){
    await Employee.create({name,email,passwordHash:hashPassword(password),role:'Admin',active:true,createdBy:'env-bootstrap'});
    console.log(`[admin] bootstrapped ${email}`);
  }else if(existing.role!=='Admin'||!existing.active){
    existing.role='Admin';existing.active=true;await existing.save();
  }
}
await bootstrapAdmin();
await Promise.all([setSetting('booking',await getSetting('booking',defaultBooking)),setSetting('site',await getSetting('site',defaultSite))]);
app.listen(PORT,'0.0.0.0',()=>{console.log(`[Xynysys CMS] ${production?'production':'development'} on ${PORT}`);console.log(`[integrations] Cloudinary: ${cloudinaryReady()?'configured':'missing'} · Resend: ${resend?'configured':'missing'} · MAIL_FROM: ${process.env.MAIL_FROM||'default'}`)});
