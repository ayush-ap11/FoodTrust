export const roleIds = [
  "owner",
  "coowner",
  "manager",
  "cook",
  "supervisor",
  "other",
] as const;
export const periods = ["lt1", "1to3", "3to5", "5to10", "gt10"] as const;
export const answers = ["yes", "no", "unsure"] as const;
export type Owner = {
  name: string;
  email: string;
  adult: boolean;
  role: (typeof roleIds)[number] | "";
  years: (typeof periods)[number] | "";
  training: (typeof answers)[number] | "";
  fostac: (typeof answers)[number] | "";
};
export const emptyOwner: Owner = {
  name: "",
  email: "",
  adult: false,
  role: "",
  years: "",
  training: "",
  fostac: "",
};
export type Stage = "language" | "phone" | "code" | "contact" | "work";
export function digits(s: string) {
  return s
    .replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 2406))
    .replace(/[^0-9]/g, "");
}
export function issues(stage: Stage, o: Owner, phone: string, code: string) {
  const errors: Partial<
    Record<
      keyof Owner | "phone" | "code",
      "invalid" | "wrong" | "badEmail" | "required"
    >
  > = {};
  if (stage === "phone" && !/^[6-9]\d{9}$/.test(phone))
    errors.phone = "invalid";
  if (stage === "code" && !/^\d{6}$/.test(code)) errors.code = "wrong";
  if (stage === "contact") {
    if (!o.name.trim()) errors.name = "required";
    if (o.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email.trim()))
      errors.email = "badEmail";
    if (!o.adult) errors.adult = "required";
  }
  if (stage === "work")
    for (const key of ["role", "years", "training", "fostac"] as const)
      if (!o[key]) errors[key] = "required";
  return errors;
}
