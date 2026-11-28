import { z } from "zod";

export const createRepairJobSchema = z.object({
  businessId: z.string().min(1, "Business ID is required"),

  serviceId: z.string().min(1, "Service ID is required"),

});

export const updateRepairJobSchema = z.object({
  jobId: z.string().min(1, "Job ID is required"),

  status: z.enum([
    "DIAGNOSING",
    "IN_REPAIR",
    "READY_FOR_PICKUP",
    "COLLECTED",
    "CANCELLED",
  ]),

  finalCost: z.number().positive().optional(),
});