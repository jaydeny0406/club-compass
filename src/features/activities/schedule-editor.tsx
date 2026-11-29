"use client";
import { useFieldArray, useWatch, type Control, type UseFormRegister } from "react-hook-form";
import { eventTypes, weekdays, newMeeting, newEvent, schoolInstant, type Meeting, type ActivityEvent } from "@/lib/activities/schedule";
import type { DraftBody } from "@/lib/validation/activity";
import { readable } from "./fields";

type ScheduleForm={meetings:Meeting[];events:ActivityEvent[]};
type Props={control:Control<DraftBody>;register:UseFormRegister<DraftBody>;timezone:string};
function Input({name,label,register,type="text"}:{name:string;label:string;register:Props["register"];type?:string}) {
 return <div className="field"><label htmlFor={name}>{label}</label><input id={name} type={type} maxLength={type==="text"?2000:undefined} {...register(name)}/></div>;
}
function Choice({name,label,options,register}:{name:string;label:string;options:readonly string[];register:Props["register"]}) {
 return <div className="field"><label htmlFor={name}>{label}</label><select id={name} {...register(name)}>{options.map(v=><option key={v} value={v}>{readable(v)}</option>)}</select></div>;
}
function Notes({name,label,register}:{name:string;label:string;register:Props["register"]}) {
 return <div className="field"><label htmlFor={name}>{label}</label><textarea id={name} rows={3} maxLength={12000} {...register(name)}/></div>;
}
export function MeetingsEditor({control,register,timezone}:Props) {
 const {fields,append,remove}=useFieldArray({control:control as unknown as Control<ScheduleForm>,name:"meetings",keyName:"fieldKey"});
 return <section><h3>Recurring meetings and practices</h3><p className="help">All times use {timezone}. Add separate rows for different seasons or weekday times. Date ranges include both endpoints; leave them blank to use the school year. Alternate weeks count from the Monday of the start date’s week. Split overnight meetings into two rows.</p>
 {fields.map((field,index)=>{const p="meetings."+index+".";return <fieldset className="schedule-row" key={field.fieldKey}><legend>Meeting {index+1}</legend>
 <Input name={p+"title"} label="Meeting title" register={register}/>
 <fieldset className="check-list field"><legend>Weekdays</legend>{weekdays.map((day,i)=><label key={day}><input type="checkbox" value={String(i+1)} {...register(p+"weekdays")}/>{day}</label>)}</fieldset>
 <div className="form-grid"><Input name={p+"start_time"} label="Start time" type="time" register={register}/><Input name={p+"end_time"} label="End time" type="time" register={register}/>
 <Choice name={p+"recurrence_type"} label="Recurrence" options={["WEEKLY","EVERY_OTHER_WEEK","VARIES"]} register={register}/>
 <Choice name={p+"schedule_precision"} label="Time precision" options={["EXACT","APPROXIMATE","VARIES"]} register={register}/>
 <Input name={p+"start_date"} label="Effective start date" type="date" register={register}/><Input name={p+"end_date"} label="Effective end date" type="date" register={register}/>
 <Input name={p+"season"} label="Season" register={register}/><Input name={p+"location"} label="Meeting location" register={register}/></div>
 <Choice name={p+"attendance_requirement"} label="Attendance" options={["REQUIRED","OPTIONAL"]} register={register}/>
 <Notes name={p+"notes"} label="Meeting notes (required when schedule varies)" register={register}/>
 <button className="button secondary" type="button" onClick={()=>remove(index)}>Remove meeting {index+1}</button>
 </fieldset>;})}
 <button className="button secondary" type="button" disabled={fields.length>=100} onClick={()=>append(newMeeting())}>Add recurring meeting</button>
 </section>;
}
export function EventsEditor({control,register,timezone}:Props) {
 const {fields,append,remove}=useFieldArray({control:control as unknown as Control<ScheduleForm>,name:"events",keyName:"fieldKey"});
 const values=(useWatch({control,name:"events"})??[]) as ActivityEvent[];
 return <section><h3>Dated events and deadlines</h3><p className="help">Enter times in {timezone}, even if your device uses another timezone. Events can span multiple days. For a deadline, enter a short reminder interval ending at the deadline. Also set the joining deadline in step 3 if it closes membership.</p>
 {fields.map((field,index)=>{const p="events."+index+".";
 let timeMessage="";
 try{const e=values[index];if(e?.starts_local&&e?.ends_local&&(schoolInstant(e.starts_local,timezone).ambiguous||schoolInstant(e.ends_local,timezone).ambiguous))timeMessage="Clocks repeat this time. This event uses the earlier occurrence.";}catch(error){timeMessage=(error as Error).message;}
 return <fieldset className="schedule-row" key={field.fieldKey}><legend>Event {index+1}</legend>
 <Input name={p+"title"} label="Event title" register={register}/>
 <Choice name={p+"event_type"} label="Event type" options={eventTypes} register={register}/>
 <div className="form-grid"><Input name={p+"starts_local"} label="Event starts (school time)" type="datetime-local" register={register}/><Input name={p+"ends_local"} label="Event ends (school time)" type="datetime-local" register={register}/></div>
 {timeMessage?<p role="status">{timeMessage}</p>:null}
 <Input name={p+"location"} label="Event location" register={register}/>
 <div className="form-grid"><Choice name={p+"attendance_requirement"} label="Event attendance" options={["REQUIRED","OPTIONAL"]} register={register}/><Choice name={p+"status"} label="Event status" options={["CONFIRMED","TENTATIVE","CANCELLED"]} register={register}/></div>
 <Notes name={p+"description"} label="Event description" register={register}/>
 <Input name={p+"external_url"} label="Event link" type="url" register={register}/>
 <Notes name={p+"travel_note"} label="Travel note" register={register}/>
 <label className="check-row"><input type="checkbox" {...register(p+"show_on_calendar")}/>Show on student calendars</label>
 <p className="help">This preference is saved for the calendar milestone. Cancelled events will not occupy calendar time.</p>
 <button className="button secondary" type="button" onClick={()=>remove(index)}>Remove event {index+1}</button>
 </fieldset>;})}
 <button className="button secondary" type="button" disabled={fields.length>=100} onClick={()=>append(newEvent())}>Add dated event</button>
 </section>;
}
