# Start (Create Project)
- The public intake is the cohort Create Project flow in `create-project-flow.ts` and `StartIntake.tsx`. One step per screen. Hire (`Discuss hiring Rhozeland`) stays private and ends on `Send brief to Rhozeland`. No vibe picker, no SmartBoard, no extra category chips, no call-credit wording.
- Save the brief through `rz_finalize_project` (owner-checked). Public answers omit pay, emails, and reference links. Compensation lives in `rz_open_roles`. The team summary and private notes live on `intake_requests`.
- Serve Start from `start.html` and the `/start` branch in `homepage-workspace-main.tsx`, including `/start/brief-sent`.
