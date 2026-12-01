
import { z } from "zod";

export const createDoctorSchema = z.object({
  businessId: z.string().min(1, "Business ID is required."),
  name: z.string().trim().min(2, "Doctor name is required."),
  specialization: z.string().trim().min(2, "Specialization is required."),
  qualification: z.string().trim().optional(),
  experience: z.number().int().min(0).optional(),
  consultationFee: z.number().min(0).default(0),
});

export const updateDoctorSchema = z.object({
  doctorId: z.string().min(1, "Doctor ID is required."),
  name: z.string().trim().min(2).optional(),
  specialization: z.string().trim().min(2).optional(),
  qualification: z.string().trim().nullable().optional(),
  experience: z.number().int().min(0).nullable().optional(),
  consultationFee: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});
