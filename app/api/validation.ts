import { z } from "zod";

const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const level = z.enum(["Beginner", "Intermediate", "Advanced", "All levels"]);
const email = z.string().trim().max(254).email("Enter a valid email address.");
const phone = text(40).refine(value => /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15, "Enter a valid WhatsApp number with its country code.");
const requestFields = {
  requestId: z.string().uuid(),
  website: z.string().max(0).optional(),
};

export const recordSchema = z.discriminatedUnion("kind", [
  z.object({ ...requestFields, kind: z.literal("join"), data: z.object({
    name: text(100), email, phone, city: text(120), occupation: text(100), consent: z.literal(true),
    interests: z.array(text(80)).min(1).max(12),
    goal: text(1000), level, availability: text(500), groupId: text(100).optional(),
  }) }),
  z.object({ ...requestFields, kind: z.literal("proposal"), data: z.object({
    name: text(100), email, phone,
    interest: text(200), goal: text(1000), level, availability: text(500),
    size: z.number().int().min(2).max(12),
  }) }),
  z.object({ ...requestFields, kind: z.literal("contact"), data: z.object({
    name: text(100), email, phone: z.union([phone, z.literal("")]).optional(), reason: text(100), message: text(5000),
  }) }),
  z.object({ ...requestFields, kind: z.literal("checkin"), data: z.object({
    completed: text(2000), difficult: text(2000), help: text(2000), next: text(2000),
  }) }),
]);

export const roadmapSchema = z.object({
  inputs: z.object({
    goal: text(1000), level,
    duration: z.number().int().min(2).max(12),
    hours: z.number().min(0.5).max(20),
    mode: z.enum(["alone", "group"]),
  }),
  weeks: z.array(z.object({
    title: text(250), milestone: text(1500),
    tasks: z.array(text(1000)).min(1).max(12),
    discussion: text(1500), checkpoint: text(1500),
    week: z.number().int().min(1).max(12).optional(),
    outcome: text(1500).optional(),
  })).min(2).max(12),
  checked: z.array(z.string().regex(/^\d{1,2}-\d{1,2}$/)).max(144),
}).superRefine((plan, ctx) => {
  if (plan.weeks.length !== plan.inputs.duration) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "The number of weeks must match the plan duration.", path: ["weeks"] });
  }
  if (new Set(plan.checked).size !== plan.checked.length || plan.checked.some((id) => {
    const [week, task] = id.split("-").map(Number);
    return !plan.weeks[week]?.tasks[task];
  })) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Progress must refer to tasks in this roadmap.", path: ["checked"] });
  }
});

export class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function readJson(request: Request, limit: number) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new RequestError("Please submit this form from the Co-efficient website.", 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new RequestError("This request must contain JSON.", 415);
  }
  if (Number(request.headers.get("content-length")) > limit) {
    throw new RequestError("Your submission is too long. Please shorten it and try again.", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError("Please complete the form before submitting.", 400);
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new RequestError("Your submission is too long. Please shorten it and try again.", 413);
      }
      body += decoder.decode(part.value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  try { return JSON.parse(body) as unknown; }
  catch { throw new RequestError("The submission could not be read. Please try again.", 400); }
}

export function requestFailure(error: unknown) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status);
  if (error instanceof z.ZodError) {
    return json(formValidationDetails(error), 400);
  }
  // Do not leak contact information, request bodies, or database details.
  return json({ error: "We could not save this right now. Your submission has not been confirmed. Please try again." }, 503);
}

// The browser uses the same rules and messages as the API. Never reflect submitted values.
export function formValidationDetails(error: z.ZodError) {
  const labels: Record<string, string> = {
    name: "Full name", email: "Email address", phone: "WhatsApp number", city: "City",
    occupation: "What you do", interests: "Interests", goal: "Learning goal", level: "Experience level",
    availability: "Availability", consent: "Privacy consent", reason: "Enquiry reason", message: "Message",
    interest: "Group interest", size: "Group size", completed: "Progress", difficult: "Difficulties",
    help: "Help needed", next: "Next step", username: "Username", displayName: "Display name",
    password: "Password", newPassword: "New password", recoveryCode: "Recovery code",
    title: "Group title", topic: "Topic", capacity: "Group size", description: "Description",
  };
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] === "data" ? issue.path[1] : issue.path[0] ?? "form");
    if (fieldErrors[field]) continue;
    const label = labels[field] ?? "This field";
    let message = `Please check ${label.toLowerCase()}.`;
    if (field === "email") message = "Enter a complete email address, such as you@example.com.";
    else if (field === "phone") message = "Enter 7–15 digits, including your country code. Spaces and + are allowed.";
    else if (field === "consent") message = "Tick the consent box to continue.";
    else if (field === "interests") message = "Choose at least one interest.";
    else if (field === "level" || field === "reason") message = `Choose ${label.toLowerCase()}.`;
    else if (field === "requestId" || field === "website") message = "Please refresh this page and submit the form again.";
    else if (issue.code === "too_small" && issue.type === "string") message = issue.minimum === 1 ? `${label} is required.` : `${label} needs at least ${issue.minimum} characters.`;
    else if (issue.code === "too_big" && issue.type === "string") message = `${label} must be ${issue.maximum} characters or fewer.`;
    else if (issue.code === "invalid_type" && issue.received === "undefined") message = `${label} is required.`;
    fieldErrors[field] = message;
  }
  const field = Object.keys(fieldErrors)[0] ?? "form";
  return { error: fieldErrors[field] ?? "Please complete the highlighted fields.", field, fieldErrors };
}
