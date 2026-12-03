
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const paramsSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required."),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const { session, response } = await requireRole("CUSTOMER");

    if (response) {
      return response;
    }

    const { appointmentId } = await params;

    const validation = paramsSchema.safeParse({ appointmentId });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment ID.",
        },
        { status: 400 }
      );
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        customerId: session.user.id,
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

    if (!["BOOKED", "CONFIRMED"].includes(appointment.status)) {
      return NextResponse.json(
        {
          success: false,
          message: "This appointment cannot be cancelled.",
        },
        { status: 400 }
      );
    }

    const cancelledAppointment = await prisma.appointment.update({
      where: {
        id: appointment.id,
      },
      data: {
        status: "CANCELLED",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Appointment cancelled successfully.",
      data: cancelledAppointment,
    });
  } catch (error) {
    console.error("CANCEL_APPOINTMENT_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to cancel appointment.",
      },
      { status: 500 }
    );
  }
}
