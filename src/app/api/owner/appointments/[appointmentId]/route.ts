
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const statusSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) {
      return response;
    }

    const { appointmentId } = await params;
    const body = await request.json();

    const validation = statusSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment status.",
        },
        { status: 400 }
      );
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        business: {
          ownerId: session.user.id,
          category: "CLINIC",
        },
      },
    });

    if (!appointment) {
      return NextResponse.json(
        {
          success: false,
          message: "Appointment not found.",
        },
        { status: 404 }
      );
    }

    const newStatus = validation.data.status;

    const validTransition =
      (appointment.status === "BOOKED" &&
        newStatus === "IN_PROGRESS") ||
      (appointment.status === "IN_PROGRESS" &&
        newStatus === "COMPLETED");

    if (!validTransition) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment status transition.",
        },
        { status: 400 }
      );
    }

    const updatedAppointment = await prisma.appointment.update({
      where: {
        id: appointment.id,
      },
      data: {
        status: newStatus,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Appointment status updated successfully.",
      data: updatedAppointment,
    });
  } catch (error) {
    console.error("UPDATE_APPOINTMENT_STATUS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update appointment status.",
      },
      { status: 500 }
    );
  }
}
