import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";

export const eventTypes=["GAME","MEET","COMPETITION","TOURNAMENT","PERFORMANCE","CONCERT","VOLUNTEER_EVENT","TRYOUT","AUDITION","APPLICATION_DEADLINE","SPECIAL_MEETING","CONFERENCE","OTHER"] as const;
export const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const text=z.string().max(12000);
export const dateInput=z.union([z.literal(""),z.iso.date()]).nullable();
const timeInput=z.union([z.literal(""),z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]);
const localInput=z.union([z.literal(""),z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).refine(v=>{try{Temporal.PlainDateTime.from(v);return true;}catch{return false;}})]);
export const meetingSchema=z.object({
 id:z.uuid(),title:text,weekdays:z.array(z.enum(["1","2","3","4","5","6","7"])).max(7),
 start_time:timeInput,end_time:timeInput,recurrence_type:z.enum(["WEEKLY","EVERY_OTHER_WEEK","VARIES"]),
 start_date:dateInput,end_date:dateInput,season:text,location:text,
 attendance_requirement:z.enum(["REQUIRED","OPTIONAL"]),schedule_precision:z.enum(["EXACT","APPROXIMATE","VARIES"]),notes:text,
}).strict();
export const eventSchema=z.object({
 id:z.uuid(),title:text,event_type:z.enum(eventTypes),starts_local:localInput,ends_local:localInput,
 location:text,attendance_requirement:z.enum(["REQUIRED","OPTIONAL"]),status:z.enum(["CONFIRMED","TENTATIVE","CANCELLED"]),
 description:text,external_url:z.string().max(2000).refine(v=>{if(!v)return true;try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}},"Use an HTTPS link."),
 travel_note:text,show_on_calendar:z.boolean(),
}).strict();
export type Meeting=z.infer<typeof meetingSchema>;
export type ActivityEvent=z.infer<typeof eventSchema>;
export function newMeeting():Meeting{return {id:crypto.randomUUID(),title:"",weekdays:[],start_time:"",end_time:"",recurrence_type:"WEEKLY",start_date:"",end_date:"",season:"",location:"",attendance_requirement:"REQUIRED",schedule_precision:"EXACT",notes:""};}
export function newEvent():ActivityEvent{return {id:crypto.randomUUID(),title:"",event_type:"OTHER",starts_local:"",ends_local:"",location:"",attendance_requirement:"REQUIRED",status:"CONFIRMED",description:"",external_url:"",travel_note:"",show_on_calendar:true};}

/** School wall time -> actual instant. Never use the browser's timezone.
 * DST gaps are rejected; repeated times use the earlier occurrence, with a warning.
 */
export function schoolInstant(local:string,timezone:string) {
 const plain=Temporal.PlainDateTime.from(local);
 const early=plain.toZonedDateTime(timezone,{disambiguation:"earlier"});
 const late=plain.toZonedDateTime(timezone,{disambiguation:"later"});
 if(!early.toPlainDateTime().equals(plain))throw new Error("This local time does not exist because clocks move forward. Choose another time.");
 return {iso:early.toInstant().toString(),ambiguous:early.epochNanoseconds!==late.epochNanoseconds};
}
export function localDate(timezone:string,now:Date=new Date()) {
 return Temporal.Instant.from(now.toISOString()).toZonedDateTimeISO(timezone).toPlainDate().toString();
}
export function localDateTime(iso:string,timezone:string) {
 return Temporal.Instant.from(iso).toZonedDateTimeISO(timezone).toPlainDateTime().toString({smallestUnit:"minute"});
}
export function eventTime(iso:string,timezone:string) {
 return new Intl.DateTimeFormat("en-US",{timeZone:timezone,month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(iso));
}
export function scheduleIssues(body:Record<string,unknown>,timezone?:string):string[] {
 const issues:string[]=[];
 const meetings=(body.meetings??[]) as Meeting[], events=(body.events??[]) as ActivityEvent[];
 if(["EXACT","APPROXIMATE"].includes(String(body.schedule_precision))&&!meetings.some(m=>m.recurrence_type!=="VARIES"&&m.schedule_precision!=="VARIES"))issues.push("Add a recurring meeting, or mark the schedule as varies");
 for(const [i,m] of meetings.entries()) {
   const label="Meeting "+(i+1)+": ";
   if(!m.title.trim())issues.push(label+"title");
   if(m.start_date&&m.end_date&&m.end_date<m.start_date)issues.push(label+"end date must follow start date");
   if(m.recurrence_type==="VARIES"||m.schedule_precision==="VARIES") {
     if(!m.notes.trim())issues.push(label+"explain the variable schedule");
   } else {
     if(!m.weekdays.length||!m.start_time||!m.end_time)issues.push(label+"weekdays and start/end times");
     if(m.start_time&&m.end_time&&m.end_time<=m.start_time)issues.push(label+"end time must follow start time; split overnight meetings into two rows");
     if(m.recurrence_type==="EVERY_OTHER_WEEK"&&!m.start_date)issues.push(label+"start date anchors alternate weeks");
   }
 }
 for(const [i,e] of events.entries()) {
   const label="Event "+(i+1)+": ";
   if(!e.title.trim())issues.push(label+"title");
   if(!e.starts_local||!e.ends_local)issues.push(label+"start and end date/time");
   else if(e.ends_local<=e.starts_local)issues.push(label+"end must follow start");
   else if(timezone)try {
     if(schoolInstant(e.ends_local,timezone).iso<=schoolInstant(e.starts_local,timezone).iso)issues.push(label+"end must follow start");
   }catch(error){issues.push(label+(error as Error).message);}
 }
 const start=body.join_window_start as string,end=body.join_window_end as string,deadline=body.join_deadline as string;
 if(start&&end&&end<start)issues.push("Joining window ends before it opens");
 if(start&&deadline&&deadline<start)issues.push("Joining deadline is before the window opens");
 return issues;
}
export function joiningStatus(body:Record<string,unknown>,timezone:string,now:Date=new Date()) {
 const today=localDate(timezone,now),start=String(body.join_window_start||""),end=String(body.join_window_end||""),deadline=String(body.join_deadline||"");
 const close=[end,deadline].filter(Boolean).sort()[0];
 if(body.is_active===false)return {label:"Currently inactive",detail:"Contact the sponsor about future availability."};
 if(body.year_ends_on&&today>String(body.year_ends_on))return {label:"School year has ended",detail:"Ask the sponsor about the next school year."};
 if(close&&today>close)return {label:"Joining window closed",detail:"The listed closing date was "+close+". Ask the sponsor whether an exception is possible."};
 if(start&&today<start)return {label:"Opens "+start,detail:"Follow the joining instructions to prepare."};
 if(today.slice(5,7)==="10"&&body.october_join_allowed==="NO")return {label:"October joining is not available",detail:"The sponsor has marked October joining as unavailable."};
 if(typeof body.capacity==="number"&&typeof body.current_count==="number"&&body.current_count>=body.capacity)return {label:"May be full — ask the sponsor",detail:"The approximate participant count has reached the listed capacity."};
 const inWindow=!!(start||close)&&(!start||today>=start)&&(!close||today<=close);
 const open=inWindow||body.rolling_join==="YES"||(today.slice(5,7)==="10"&&body.october_join_allowed==="YES");
 const method=String(body.join_method||"");
 const methodLabels:Record<string,string>={APPLICATION:"Application required",TRYOUT:"Tryout required",AUDITION:"Audition required",INVITATION:"Invitation or nomination required",COURSE_BASED:"Course enrollment required"};
 if(methodLabels[method])return {label:methodLabels[method],detail:(open?"The listed joining window is open. ":"Confirm current availability with the sponsor. ")+"Follow the steps below; participation is not guaranteed."};
 if(open&&method==="OPEN")return {label:"Open to join now",detail:close?"Complete the joining steps by "+close+" (school local date, inclusive).":"Follow the joining steps and confirm details with the sponsor."};
 return {label:"Ask the sponsor",detail:body.late_join_allowed==="NO"?"Late joining is not normally allowed. Confirm the next joining opportunity.":"Current joining availability is not confirmed. Check the instructions and contact the sponsor."};
}
