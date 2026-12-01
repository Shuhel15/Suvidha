
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const doctorLeaveSchema = z.object({
  doctorId: z.string().min(1, "Doctor ID is required."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format."),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const body = await request.json();
    const validation = doctorLeaveSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid leave details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { doctorId, date, reason } = validation.data;

    const leaveDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(leaveDate.getTime()) ||
      leaveDate.toISOString().slice(0, 10) !== date
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid leave date." },
        { status: 400 }
      );
    }

    const doctor = await prisma.doctor.findFirst({
      where: {
        id: doctorId,
        business: {
          ownerId: session.user.id,
          category: "CLINIC",
        },
      },
      select: {
        id: true,
      },
    });

    if (!doctor) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor not found or access denied.",
        },
        { status: 404 }
      );
    }

    const existingLeave = await prisma.doctorLeave.findUnique({
      where: {
        doctorId_date: {
          doctorId: doctor.id,
          date: leaveDate,
        },
      },
    });

    if (existingLeave) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor already has leave on this date.",
        },
        { status: 409 }
      );
    }

    const leave = await prisma.doctorLeave.create({
      data: {
        doctorId: doctor.id,
        date: leaveDate,
        reason,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Doctor leave added successfully.",
        data: { leave },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE_DOCTOR_LEAVE_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while adding doctor leave.",
      },
      { status: 500 }
    );
  }
}
