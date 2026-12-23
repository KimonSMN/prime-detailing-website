const junior = ["Maintenance Wash", "Exterior Detailing"];
const senior = [...junior, "Interior Detailing", "Chemical Decontamination", "Fabric Extraction", "Engine Bay Detailing"];
const juniorPaint = [...senior, "DA & Rotary polishing", "Paint Defect identification", "Correct pad & compound selection",
  "Single-stage & two-stage corrections", "Entry level ceramic coating application"];
const seniorPaint = [...juniorPaint, "Advanced multi-stage correction", "Safe isolated defect removal",
  "Professional level ceramic coating application", "Independently completing jobs", "Training Junior detailers"];
const master = [...seniorPaint, "Advanced wet sanding where needed", "Experience with classic, exotic, luxury vehicles",
  "Professional certifications", "Advanced Paint correction"];
const lead = ["Supervising other detailers", "Allocating tasks and managing workflow", "Training new employees", "Ensuring deadlines are met"];

export const employeeTitles = [
  { title: "Junior Detailer", skills: junior },
  { title: "Senior Detailer", skills: senior },
  { title: "Junior Paint Correction & Detailing technician", skills: juniorPaint },
  { title: "Senior Paint Correction & Detailing technician", skills: seniorPaint },
  { title: "Master Detailer", skills: master },
  { title: "Lead Detailer", skills: lead },
] as const;
export const unassignedTitle = "Unassigned";
const skillKey = (skill: string) => skill.trim().toLowerCase();
export function hasApprovedSkill(skills: string[], skill: string) {
  return skills.some(value => skillKey(value) === skillKey(skill));
}
export function missingTitleSkills(title: string, skills: string[]) {
  const preset = employeeTitles.find(item => item.title === title);
  return preset ? preset.skills.filter(skill => !hasApprovedSkill(skills, skill)) : null;
}
export function validTitleUpdate(previous: string, title: string, skills: string[]) {
  if (title === unassignedTitle) return true;
  const missing = missingTitleSkills(title, skills);
  return missing ? missing.length === 0 : title === previous;
}
export const titleSkills = [...new Set(employeeTitles.flatMap(item => [...item.skills]))];
