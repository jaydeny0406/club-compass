"use client";
import {useActionState} from "react";
import {createActivity} from "./actions";
export function CreateActivityForm({schoolSlug,types,years}:{schoolSlug:string;types:{id:string;name:string}[];years:{id:string;label:string;is_current:boolean}[]}) {
 const [state,action,pending]=useActionState(createActivity.bind(null,schoolSlug),{message:""});
 return <form action={action} className="panel stack">
 <div className="field"><label htmlFor="name">Official activity name</label><input id="name" name="name" required minLength={2} maxLength={160}/></div>
 <div className="field"><label htmlFor="type">Activity type</label><select id="type" name="type" required defaultValue=""><option value="" disabled>Select a type</option>{types.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
 <div className="field"><label htmlFor="year">School year</label><select id="year" name="year" defaultValue={years.find(y=>y.is_current)?.id}>{years.map(y=><option key={y.id} value={y.id}>{y.label}</option>)}</select></div>
 {state.message?<p role="alert" className="message error">{state.message}</p>:null}
 <button className="button primary" disabled={pending}>{pending?"Creating…":"Create activity draft"}</button>
 </form>;
}
