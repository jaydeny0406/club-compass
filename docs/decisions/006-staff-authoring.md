# Decision 006: staff authoring and immediate published updates

The user chose immediate updates when assigned staff save an already published activity (November 28, 2026). A valid save updates the published record atomically. Incomplete edits remain recoverable in a private working draft while the last valid publication stays available; the editor clearly reports this condition. First publication still requires an administrator unless the school explicitly allows staff publishing.

A private activity_drafts row stores the structured working form and optimistic version. Published fields remain typed ActivityProfile columns; categories, meetings and events use normalized school-scoped child tables. Students never receive private draft JSON. All writes go through narrowly scoped, identity-checking database functions with locked versions. Saving, initial creation, review and publication are transactional. No service key is used in application requests.

The demo-school bootstrap enables staff creation so the teacher-to-student walkthrough works. New schools retain the existing conservative database defaults. Category/type configuration and assignment management remain school administrator operations; the full management UI stays in Milestone 7. Milestone 2 provides only the review/publication workflow required to complete authoring.

Nine steps use React Hook Form, shared field metadata and Zod. Draft validation permits incomplete answers; publication validation is stricter and also enforced in PostgreSQL. Browser recovery is keyed by user/school/profile, with explicit restore/discard and conflict handling. It supplements confirmed server persistence rather than replacing it.
