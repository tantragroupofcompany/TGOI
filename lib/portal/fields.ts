export const statuses = [
  "Received",
  "Under Review",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
];
export const enquiryTypes = [
  "Business",
  "General",
  "Partnership",
  "Employment",
];
export const sections = [
  "Home",
  "Company",
  "Introduction",
  "About",
  "Announcements",
];
export const jobFields = {
  title: "Position title",
  category: "Job category",
  location: "Location",
  employment_type: "Employment type",
  description: "Job description",
  responsibilities: "Responsibilities",
  qualification: "Qualifications",
  experience: "Experience requirements",
  salary: "Salary (only if approved for publication)",
};
export const modes = [
  "Content",
  "Vacancies",
  "Applications",
  "Enquiries",
] as const;
export type Mode = (typeof modes)[number];
