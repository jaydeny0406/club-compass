import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { localSettings } from "../../scripts/local-supabase.mjs";

async function login(page:Page,role:"teacher"|"student"|"admin") {
 await page.goto("/login");
 await page.getByLabel("Email",{exact:true}).fill(role+"@club-compass.test");
 await page.getByLabel("Password",{exact:true}).fill(role==="teacher"?"TeacherDemo123!":role==="admin"?"AdminDemo123!":"StudentDemo123!");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page).toHaveURL(/\/s\/naperville-north\//);
}
async function saved(page:Page,live=false) {
 await expect(page.getByRole("status")).toHaveText(live?"Saved and live for students.":"Draft saved.",{timeout:20_000});
}
test("teacher creates, resumes, previews, publishes through admin, and updates live",async({browser,page},testInfo)=>{
 test.setTimeout(150_000);
 const settings=localSettings();
 const adminDb=createClient(settings.API_URL,settings.SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 let profileId="";
 const adminContext=await browser.newContext(),studentContext=await browser.newContext();
 try {
 await login(page,"teacher");
 await page.getByRole("link",{name:"Create activity",exact:true}).click();
 const name="Browser science "+Date.now()+" "+testInfo.project.name;
 await page.getByLabel("Official activity name",{exact:true}).fill(name);
 await page.getByLabel("Activity type",{exact:true}).selectOption({label:"Competition Team"});
 await page.getByRole("button",{name:"Create activity draft"}).click();
 await expect(page).toHaveURL(/\/staff\/activities\/[0-9a-f-]{36}$/);
 profileId=page.url().split("/").at(-1)!;
 await page.getByLabel("Primary category").selectOption({label:"STEM"});
 await page.getByLabel("Academic competition",{exact:true}).check();
 await page.getByRole("button",{name:"2. Purpose",exact:true}).click();
 await page.getByLabel("One-sentence summary").fill("Hands-on science for curious students.");
 await page.getByLabel("Full description").fill("Learn through experiments and teamwork.");
 await page.getByLabel("What do students actually do?").fill("Build experiments and discuss results.");
 await saved(page);
 await page.reload();
 await page.getByRole("button",{name:"2. Purpose",exact:true}).click();
 await expect(page.getByLabel("Full description")).toHaveValue("Learn through experiments and teamwork.");
 await page.getByRole("button",{name:"3. Joining",exact:true}).click();
 await page.getByLabel("How students join").selectOption("OPEN");
 await page.getByLabel("Is this beginner friendly?").selectOption("YES");
 await page.getByLabel("Required experience").fill("No previous experience needed.");
 await page.getByLabel("Steps to join").fill("Contact the school sponsor.");
 await page.getByRole("button",{name:"4. Commitment",exact:true}).click();
 await page.getByLabel("Time commitment",{exact:false}).selectOption("KNOWN");
 await page.getByLabel("Typical weekly hours").fill("2");
 await page.getByRole("button",{name:"5. Schedule",exact:true}).click();
 await page.getByLabel("How predictable is the schedule?").selectOption("VARIES");
 await page.getByLabel("Schedule explanation").fill("Check the school bulletin for each meeting.");
 await page.getByRole("button",{name:"7. Contact",exact:true}).click();
 await page.getByLabel("Teacher, coach or sponsor name(s)").fill("Demo Sponsor");
 await page.getByLabel("Official school contact email").fill("sponsor@example.test");
 await saved(page);
 await page.getByRole("button",{name:"9. Review",exact:true}).click();
 await expect(page.getByText("All required information is complete.")).toBeVisible();
 await page.getByRole("button",{name:"Submit for review",exact:true}).click();
 await expect(page.getByRole("status")).toHaveText("Submitted for review.");
 const admin=await adminContext.newPage();await login(admin,"admin");
 await admin.goto("/s/naperville-north/staff/activities/"+profileId);
 await admin.getByRole("button",{name:"9. Review",exact:true}).click();
 await admin.getByRole("button",{name:"Publish activity",exact:true}).click();
 await expect(admin.getByRole("status")).toHaveText("Published for students.");
 const student=await studentContext.newPage();await login(student,"student");
 await student.getByRole("link",{name,exact:true}).click();
 await expect(student.getByText("Learn through experiments and teamwork.",{exact:true})).toBeVisible();
 await expect(student.getByText("STEM",{exact:true})).toBeVisible();
 await expect(student.getByText("Academic competition",{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole("button",{name:"2. Purpose",exact:true}).click();
 await page.getByLabel("Full description").fill("Updated by the teacher after publication.");
 await saved(page,true);
 await student.reload();
 await expect(student.getByText("Updated by the teacher after publication.",{exact:true})).toBeVisible();
 // Network failure keeps text on this device and restores it after reload.
 await page.route("**/*",route=>route.request().method()==="POST"?route.abort():route.continue());
 await page.getByLabel("Full description").fill("Recovery description after an interrupted save.");
 await expect(page.getByRole("status")).toContainText("Could not reach the server",{timeout:20_000});
 await page.unroute("**/*");
 await page.reload();
 await expect(page.getByRole("heading",{name:"Unsaved work found on this device"})).toBeVisible();
 await page.getByRole("button",{name:"Restore local edits"}).click();
 await page.getByRole("button",{name:"2. Purpose",exact:true}).click();
 await expect(page.getByLabel("Full description")).toHaveValue("Recovery description after an interrupted save.");
 await page.getByRole("button",{name:"Save draft",exact:true}).click();
 await saved(page,true);
 await student.reload();
 await expect(student.getByText("Recovery description after an interrupted save.",{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:testInfo.outputPath("activity-editor.png"),fullPage:true});
 } finally {
 await adminContext.close();await studentContext.close();
 if(profileId){const {data}=await adminDb.from("activity_profiles").select("activity_id").eq("id",profileId).maybeSingle();if(data){const {error}=await adminDb.from("activities").delete().eq("id",data.activity_id);if(error)throw new Error("Could not clean browser fixture: "+error.message);}}
 }
});
