import { businesses } from "@/lib/site-data";

export const enquiryTopics = [
  { value: "general", label: "General" },
  ...businesses.map(({ slug, name }) => ({ value: slug, label: name })),
  { value: "partner", label: "Partnership Program" }
];

export const enquiryLimits = { name: 100, email: 254, message: 2000 };
