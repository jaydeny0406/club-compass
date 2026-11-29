import type { ReactNode } from "react";
import { fields, steps, readable } from "./fields";
import type { DraftBody } from "@/lib/validation/activity";

export function ProfileView({body,types,categories,yearLabel,timezone,children,embedded=false}:{body:DraftBody;types:{id:string;name:string}[];categories:{id:string;name:string}[];yearLabel:string;timezone:string;children?:ReactNode;embedded?:boolean}) {
 function display(key:string,value:unknown):ReactNode {
   if(value==null||value===""||(Array.isArray(value)&&!value.length)) return <span className="meta">Not provided</span>;
   if(key==="activity_type_id") return types.find(t=>t.id===value)?.name??"Not provided";
   if(key==="primary_category_id") return categories.find(c=>c.id===value)?.name??"Not provided";
   if(key==="category_ids") return (value as string[]).map(id=>categories.find(c=>c.id===id)?.name).filter(Boolean).join(", ")||"None";
   if(typeof value==="boolean") return value?"Yes":"No";
   const field=fields.find(f=>f.key===key);
   if(field?.kind==="url") return <a href={String(value)} rel="noopener noreferrer" target="_blank">Open approved link</a>;
   if(field?.kind==="email") return <a href={"mailto:"+value}>{String(value)}</a>;
   if(field?.kind==="links") return <ul>{(value as string[]).map(url=><li key={url}><a href={url} rel="noopener noreferrer" target="_blank">{url}</a></li>)}</ul>;
   if(Array.isArray(value)) return value.map(v=>readable(String(v))).join(", ");
   return ["select","choice"].includes(field?.kind??"")?readable(String(value)):String(value);
 }
 const Title=embedded?"h2":"h1";
 return <div className="profile-view">
   <p className="eyebrow">{types.find(t=>t.id===body.activity_type_id)?.name??"Activity"} · {yearLabel}</p>
   <Title>{String(body.official_name||"Untitled activity")}</Title>
   <p className="lede">{String(body.short_description||"Summary not provided.")}</p>
   <p className="meta">Times use the school timezone: {timezone}.</p>
   {children}
   {[0,1,2,3,4,6,7].map(step=><section className="panel profile-section" key={step}><h2>{steps[step]}</h2><dl>
     {fields.filter(f=>f.step===step&&!["official_name","short_description"].includes(f.key)).map(field=><div key={field.key}><dt>{field.label}</dt><dd>{display(field.key,body[field.key])}</dd></div>)}
   </dl></section>)}
 </div>;
}
