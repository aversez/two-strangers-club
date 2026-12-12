import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import * as meetings from "./meetings.server";

const id = z.string().regex(/^[a-f0-9]{32}$/);
const profile = z.string().uuid();

export const getMeetings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => meetings.history(context));

export const exportMeetings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => meetings.exportRecords(context));

export const getMemberReviews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => profile.parse(input))
  .handler(({ context, data }) => meetings.profileFeedback(context, data));

export const issueMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => profile.parse(input))
  .handler(({ context, data }) => meetings.issue(context, data));

export const confirmMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z.object({ target: profile, code: z.string().max(600) }).parse(input),
  )
  .handler(({ context, data }) =>
    meetings.confirm(context, data.target, data.code),
  );

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: FormData) => input)
  .handler(async ({ context, data }) => {
    const clip = data.get("video");
    const file = clip instanceof File && clip.size > 0 ? clip : null;
    const text = z
      .string()
      .trim()
      .min(file ? 0 : 10)
      .max(1000)
      .parse(data.get("text"));
    const rating = z.coerce
      .number()
      .int()
      .min(1)
      .max(5)
      .parse(data.get("rating"));
    return meetings.review(context, {
      id: id.parse(data.get("id")),
      rating,
      text,
      offer: data.get("offer") === "yes",
      file,
    });
  });

export const setPublication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({ id, action: z.enum(["accept", "hide", "withdraw"]) })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await meetings.publish(context, data.id, data.action);
    return true;
  });

export const getIncidentRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({ id, caseNumber: z.string().trim().min(5).max(100) })
      .parse(input),
  )
  .handler(({ context, data }) =>
    meetings.lookup(context, data.id, data.caseNumber),
  );
