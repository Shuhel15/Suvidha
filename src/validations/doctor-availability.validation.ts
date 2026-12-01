
import { z } from "zod";

export const doctorAvailabilitySchema = z
  .object({
    doctorId: z.string().min(1, "Doctor ID is required."),

    schedules: z
      .array(
        z
          .object({
            dayOfWeek: z.number().int().min(1).max(7),

            startTime: z.string().regex(
              /^([01]\d|2[0-3]):[0-5]\d$/,
              "Invalid start time."
            ).nullable(),

            endTime: z.string().regex(
              /^([01]\d|2[0-3]):[0-5]\d$/,
              "Invalid end time."
            ).nullable(),

            isAvailable: z.boolean(),
          })
          .superRefine((schedule, ctx) => {
            if (!schedule.isAvailable) {
              if (schedule.startTime !== null || schedule.endTime !== null) {
                ctx.addIssue({
                  code: "custom",
                  message: "Unavailable days must have null timings.",
                });
              }

              return;
            }

            if (!schedule.startTime || !schedule.endTime) {
              ctx.addIssue({
                code: "custom",
                message: "Start time and end time are required.",
              });

              return;
            }

            if (schedule.startTime >= schedule.endTime) {
              ctx.addIssue({
                code: "custom",
                message: "End time must be after start time.",
              });
            }
          })
      )
      .min(1, "At least one schedule is required.")
      .max(7, "Maximum 7 schedules are allowed."),
  })
  .superRefine((data, ctx) => {
    const days = data.schedules.map((schedule) => schedule.dayOfWeek);

    if (new Set(days).size !== days.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate days are not allowed.",
        path: ["schedules"],
      });
    }
  });
