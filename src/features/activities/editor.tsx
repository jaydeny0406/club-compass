"use client";
import { MeetingsEditor, EventsEditor } from "./schedule-editor";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { fields, steps, choices, readable, type ActivityField } from "./fields";
import { publicationIssues, type DraftBody } from "@/lib/validation/activity";
import { saveDraft, reviewActivity, type SaveResult } from "./actions";
import { ProfileView } from "./profile-view";

type Props = {
 schoolSlug:string;schoolId:string;userId:string;profileId:string;initialBody:DraftBody;initialVersion:number;
 reviewStatus:string;revisionNote:string|null;published:boolean;canPublish:boolean;isAdmin:boolean;
 types:{id:string;name:string}[];categories:{id:string;name:string}[];yearLabel:string;timezone:string;
};
type Recovery = {body:DraftBody;baseVersion:number};
export function ActivityEditor(props:Props) {
 const {register,control,subscribe,getValues,reset}=useForm<DraftBody>({defaultValues:props.initialBody,shouldUnregister:false});
 const values=useWatch({control}) as DraftBody;
 const [step,setStep]=useState(0),[message,setMessage]=useState("All changes saved."),[busy,setBusy]=useState(false);
 const [status,setStatus]=useState(props.reviewStatus),[conflict,setConflict]=useState(false);
 const [recovery,setRecovery]=useState<Recovery|null>(null),[storageWarning,setStorageWarning]=useState(false),[note,setNote]=useState("");
 const key="club-compass:draft:"+props.userId+":"+props.schoolId+":"+props.profileId;
 const version=useRef(props.initialVersion),saved=useRef(JSON.stringify(props.initialBody)),dirty=useRef(false);
 const blocked=useRef(false),inflight=useRef<Promise<boolean>|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const mounted=useRef(true);
 const issues=publicationIssues(values,props.timezone);
 const requiredCount=fields.filter(f=>f.required).length+5;
 const percent=Math.round(Math.max(0,requiredCount-issues.length)/requiredCount*100);
 const persistLocal=useCallback((body:DraftBody)=>{
   try {localStorage.setItem(key,JSON.stringify({body,baseVersion:version.current}));} catch {setStorageWarning(true);}
 },[key]);
 const flush=useCallback(async ():Promise<boolean>=>{
   if(timer.current) clearTimeout(timer.current);
   if(blocked.current) return false;
   if(inflight.current) return inflight.current;
   if(JSON.stringify(getValues())===saved.current){dirty.current=false;return true;}
   const task=(async()=>{
     setBusy(true);
     try {
       while(!blocked.current) {
         const body=structuredClone(getValues());
         const serialized=JSON.stringify(body);
         if(serialized===saved.current) {dirty.current=false;return true;}
         setMessage("Saving…");
         let result:SaveResult;
         try {result=await saveDraft(props.schoolSlug,props.profileId,version.current,body);}
         catch {result={ok:false,message:"Could not reach the server. Your changes remain here. Reconnect and choose Save draft."};}
         if(!mounted.current) return false;
         if(!result.ok) {
           blocked.current=!!result.conflict;setConflict(!!result.conflict);setMessage(result.message);persistLocal(getValues());return false;
         }
         version.current=result.version!;
         saved.current=serialized;
         setStatus(result.live?"PUBLISHED":"DRAFT");
         setMessage(result.live?"Saved and live for students.":props.published?"Draft saved. Complete required answers to update the live version.":"Draft saved.");
         if(JSON.stringify(getValues())===serialized) {
           dirty.current=false;
           try {localStorage.removeItem(key);} catch {}
           return true;
         }
       }
       return false;
     } finally {inflight.current=null;if(mounted.current)setBusy(false);}
   })();
   inflight.current=task;
   return task;
 },[getValues,key,persistLocal,props.profileId,props.published,props.schoolSlug]);
 useEffect(()=>{
   mounted.current=true;
   try {
     const local=localStorage.getItem(key);
     if(local) {
       const candidate=JSON.parse(local) as Recovery;
       if(candidate.body && JSON.stringify(candidate.body)!==saved.current) {
         blocked.current=true;
         // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrate external browser recovery storage only after mounting.
         setRecovery(candidate);
       }
     }
   } catch {
     setStorageWarning(true);
   }
   const unsubscribe=subscribe({formState:{values:true},callback:({values:next})=>{
     if(JSON.stringify(next)===saved.current)return;
     dirty.current=true;setMessage("Unsaved changes…");persistLocal(next);
     if(timer.current)clearTimeout(timer.current);
     timer.current=setTimeout(()=>void flush(),900);
   }});
   const leave=(event:BeforeUnloadEvent)=>{if(dirty.current){event.preventDefault();event.returnValue="";}};
   const online=()=>{if(dirty.current&&!blocked.current)void flush();};
   window.addEventListener("beforeunload",leave);window.addEventListener("online",online);
   return ()=>{mounted.current=false;unsubscribe();if(timer.current)clearTimeout(timer.current);window.removeEventListener("beforeunload",leave);window.removeEventListener("online",online);};
 },[flush,key,persistLocal,subscribe]);
 async function review(decision:"SUBMIT"|"PUBLISH"|"RETURN") {
   if(!await flush())return;
   setBusy(true);
   try {
     const result=await reviewActivity(props.schoolSlug,props.profileId,version.current,decision,note);
     setMessage(result.message);
     if(result.ok){version.current=result.version!;setStatus(result.status!);}
     else if(result.conflict){blocked.current=true;setConflict(true);}
   } catch {setMessage("The request could not finish. Your draft is preserved; try again.");}
   finally{setBusy(false);}
 }
 function renderField(field:ActivityField) {
   const common={id:field.key,...register(field.key)};
   const optionList=field.kind==="type"?props.types:field.kind==="category"?props.categories:null;
   if(field.kind==="boolean") return <label className="check-row" key={field.key}><input type="checkbox" {...register(field.key)}/>{field.label}</label>;
   if(["multi","categories"].includes(field.kind)) {
     const options=field.kind==="categories"?props.categories.map(c=>({value:c.id,label:c.name})):field.options!.map(value=>({value,label:readable(value)}));
     return <fieldset className="field check-list" key={field.key}><legend>{field.label} <span className="meta">(optional)</span></legend>{options.map(o=><label key={o.value}><input type="checkbox" value={o.value} {...register(field.key)}/>{o.label}</label>)}</fieldset>;
   }
   return <div className="field" key={field.key}><label htmlFor={field.key}>{field.label} <span className="meta">{field.required?"(required to publish)":"(optional)"}</span></label>
   {optionList||["choice","select"].includes(field.kind)?<select {...common}><option value="">Not provided</option>{optionList?optionList.map(o=><option key={o.id} value={o.id}>{o.name}</option>):(field.kind==="choice"?choices:field.options!).map(o=><option key={o} value={o}>{readable(o)}</option>)}</select>:
   field.kind==="textarea"?<textarea rows={4} maxLength={12000} {...common}/>:
   ["tags","links"].includes(field.kind)?<input id={field.key} defaultValue={(props.initialBody[field.key] as string[]??[]).join(", ")} {...register(field.key,{setValueAs:v=>typeof v==="string"?v.split(",").map(s=>s.trim()).filter(Boolean):v})}/>: 
   ["integer","number"].includes(field.kind)?<input id={field.key} type="number" min="0" step={field.kind==="integer"?"1":"0.25"} {...register(field.key,{setValueAs:v=>v==null||v===""?null:Number(v)})}/>:
   <input type={field.kind==="date"?"date":field.kind==="url"?"url":field.kind==="email"?"email":"text"} maxLength={field.key==="short_description"?500:field.key==="official_name"?160:2000} {...common}/>}
   {["tags","links"].includes(field.kind)?<p className="help">Separate entries with commas.</p>:null}
   {["image_url","student_leaders","social_links"].includes(field.key)?<p className="help">Only include content your school permits you to publish.</p>:null}
   </div>;
 }
 return <div className="editor">
 <div className="editor-heading"><div><p className="eyebrow">Activity questionnaire · {props.yearLabel}</p><h1>{String(values.official_name||"Activity draft")}</h1><p className="meta">Status: {readable(status)} · {props.timezone}</p></div>
 <Link href={"/s/"+props.schoolSlug+"/staff"} className="button secondary" onClick={e=>{if(dirty.current&&!window.confirm("Some changes are not yet saved to the server. Leave this page?"))e.preventDefault();}}>My activities</Link></div>
 <div className="save-bar"><p role="status" aria-live="polite">{message}</p><button type="button" className="button primary" disabled={busy||conflict||!!recovery} onClick={()=>void flush()}>Save draft</button><Link className="button secondary" target="_blank" href={"/s/"+props.schoolSlug+"/staff/activities/"+props.profileId+"/preview"}>Open saved preview</Link></div>
 {storageWarning?<p role="alert">Browser recovery storage is unavailable. Keep this page open until the server confirms your save.</p>:null}
 {props.revisionNote?<p className="message">Administrator feedback: {props.revisionNote}</p>:null}
 {recovery?<div className="panel"><h2>Unsaved work found on this device</h2><p>{recovery.baseVersion===props.initialVersion?"Restore your local edits or keep the saved server version.":"The server has a newer version. Restoring will load your local copy for comparison; review it before saving over the newer version."}</p><button className="button secondary" type="button" onClick={()=>{if(recovery.baseVersion!==props.initialVersion&&!window.confirm("The server changed since these edits. Restore your local copy and use it as the next saved version?"))return;blocked.current=false;reset(recovery.body);dirty.current=true;setRecovery(null);persistLocal(recovery.body);}}>Restore local edits</button> <button className="button secondary" type="button" onClick={()=>{localStorage.removeItem(key);blocked.current=false;setRecovery(null);}}>Keep server version</button></div>:null}
 {conflict?<div className="message error" role="alert"><p>Your local edits were kept. Reload to review the newer server version and choose whether to restore your local copy.</p><button type="button" className="button secondary" onClick={()=>window.location.reload()}>Reload latest version</button></div>:null}
 <label className="help" htmlFor="completion">Required information: {percent}% complete</label><progress id="completion" max={100} value={percent}/>
 <nav className="step-nav" aria-label="Questionnaire steps">{steps.map((label,index)=><button type="button" className={step===index?"step active":"step"} aria-current={step===index?"step":undefined} key={label} onClick={()=>setStep(index)}>{index+1}. {label}</button>)}</nav>
 <form onSubmit={e=>{e.preventDefault();void flush();}} noValidate className="panel">
 <h2>{step+1}. {steps[step]}</h2><p className="help">You can leave optional answers blank. Drafts can be saved before all required answers are complete.</p>
 {step<8?fields.filter(f=>f.step===step).map(renderField):<><h3>Ready to share?</h3>{issues.length?<div className="message error"><p>Complete these items before publishing:</p><ul>{issues.map(issue=><li key={issue}>{issue}</li>)}</ul></div>:<p>All required information is complete.</p>}
 <div className="action-row"><button className="button secondary" type="button" disabled={busy||conflict||!!issues.length} onClick={()=>void review("SUBMIT")}>Submit for review</button>{props.canPublish?<button className="button primary" type="button" disabled={busy||conflict||!!issues.length} onClick={()=>void review("PUBLISH")}>Publish activity</button>:null}</div>
 {props.isAdmin?<div className="field"><label htmlFor="revision-note">Revision feedback</label><textarea id="revision-note" value={note} onChange={e=>setNote(e.target.value)}/><button className="button secondary" type="button" disabled={busy||!note.trim()} onClick={()=>void review("RETURN")}>Return for revision</button></div>:null}
 <h2>Student preview</h2><ProfileView embedded body={values} types={props.types} categories={props.categories} yearLabel={props.yearLabel} timezone={props.timezone}/></>}
 {step===4?<MeetingsEditor control={control} register={register} timezone={props.timezone}/>:null}
 {step===5?<EventsEditor control={control} register={register} timezone={props.timezone}/>:null}
 <div className="action-row"><button type="button" className="button secondary" disabled={step===0} onClick={()=>setStep(s=>s-1)}>Previous step</button><button type="button" className="button primary" disabled={step===8} onClick={()=>setStep(s=>s+1)}>Next step</button></div>
 </form></div>;
}
