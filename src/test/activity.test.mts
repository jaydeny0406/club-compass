import assert from "node:assert/strict";
import test from "node:test";
import {draftSchema,emptyDraft,publicationIssues} from "../lib/validation/activity.ts";
test("incomplete drafts persist but cannot be published",()=>{
 const body=emptyDraft("Science team","20000000-0000-4000-8000-000000000001");
 body.full_description="An unfinished description that must not disappear.";
 assert.equal(draftSchema.safeParse(body).success,true);
 assert.ok(publicationIssues(body).includes("Steps to join"));
});
test("draft input rejects unsafe links, forged workflow fields and negative hours",()=>{
 const body=emptyDraft();
 assert.equal(draftSchema.safeParse({...body,signup_url:"javascript:alert(1)"}).success,false);
 assert.equal(draftSchema.safeParse({...body,status:"PUBLISHED"}).success,false);
 assert.equal(draftSchema.safeParse({...body,weekly_hours_typical:-1}).success,false);
});
test("publication distinguishes unknown commitment from zero and rejects reversed hours",()=>{
 const body=emptyDraft();body.commitment_precision="KNOWN";
 assert.ok(publicationIssues(body).includes("Typical weekly hours"));
 body.weekly_hours_typical=0;
 assert.ok(!publicationIssues(body).includes("Typical weekly hours"));
 body.weekly_hours_min=5;body.weekly_hours_max=2;
 assert.ok(publicationIssues(body).some(issue=>issue.includes("minimum")));
});
