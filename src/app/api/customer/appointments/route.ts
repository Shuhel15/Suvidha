import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import {
  generateTimeSlots,
  getAvailableSlots,
} from "@/services/appointment.service";

const appointmentSchema = z.object({
  doctorId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

const bookedStatuses = [
  "BOOKED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
] as const;

export async function POST(request: Request) {
  try {
    const { session, response } = await requireRole("CUSTOMER");

    if (response) return response;

    const body = await request.json();
    const validation = appointmentSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment details.",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { doctorId, serviceId, date, startTime } = validation.data;

    const appointmentDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(appointmentDate.getTime()) ||
      appointmentDate.toISOString().slice(0, 10) !== date
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid appointment date." },
        { status: 400 },
      );
    }

    const appointment = await prisma.$transaction(
      async (tx) => {
        // Find active doctor
        const doctor = await tx.doctor.findFirst({
          where: {
            id: doctorId,
            isActive: true,
            business: {
              is: {
                category: "CLINIC",
              },
            },
          },
          select: {
            id: true,
            businessId: true,
          },
        });

        if (!doctor) {
          throw new Error("DOCTOR_NOT_FOUND");
        }

        // Find active service
        const service = await tx.service.findFirst({
          where: {
            id: serviceId,
            isActive: true,
            businessId: doctor.businessId,
          },
          select: {
            id: true,
            duration: true,
          },
        });

        if (!service || service.duration <= 0) {
          throw new Error("SERVICE_NOT_FOUND");
        }

        // Check doctor leave
        const leave = await tx.doctorLeave.findUnique({
          where: {
            doctorId_date: {
              doctorId: doctor.id,
              date: appointmentDate,
            },
          },
        });

        if (leave) {
          throw new Error("DOCTOR_ON_LEAVE");
        }

        // Find weekly availability
        const dayOfWeek = appointmentDate.getUTCDay() || 7;

        const availability = await tx.doctorAvailability.findUnique({
          where: {
            doctorId_dayOfWeek: {
              doctorId: doctor.id,
              dayOfWeek,
            },
          },
        });

        if (!availability || !availability.isAvailable) {
          throw new Error("DOCTOR_NOT_AVAILABLE");
        }

        // Generate valid slots
        const allSlots = generateTimeSlots(
          availability.startTime,
          availability.endTime,
          service.duration,
        );

        // Fetch existing appointments
        const bookedAppointments = await tx.appointment.findMany({
          where: {
            doctorId: doctor.id,
            appointmentDate,
            status: {
              in: [...bookedStatuses],
            },
          },
          select: {
            startTime: true,
            endTime: true,
          },
        });

        const availableSlots = getAvailableSlots(allSlots, bookedAppointments);

        // Verify selected slot
        const selectedSlot = availableSlots.find(
          (slot) => slot.startTime === startTime,
        );

        if (!selectedSlot) {
          throw new Error("SLOT_NOT_AVAILABLE");
        }

        // Create appointment
        return tx.appointment.create({
          data: {
            customerId: session.user.id,
            businessId: doctor.businessId,
            doctorId: doctor.id,
            serviceId: service.id,
            appointmentDate,
            startTime: selectedSlot.startTime,
            endTime: selectedSlot.endTime,
          },
        });
      },
      {
        isolationLevel: "Serializable",
        maxWait: 10000,
        timeout: 25000,
      },
    );

    return NextResponse.json(
      {
        success: true,
        message: "Appointment booked successfully.",
        data: { appointment },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("BOOK_APPOINTMENT_ERROR:", error);

    const errorCode = error instanceof Error ? error.message : "";

    const errorResponses: Record<string, { message: string; status: number }> =
      {
        DOCTOR_NOT_FOUND: {
          message: "Doctor not found or inactive.",
          status: 404,
        },
        SERVICE_NOT_FOUND: {
          message: "Service not found or inactive.",
          status: 404,
        },
        DOCTOR_ON_LEAVE: {
          message: "Doctor is on leave on this date.",
          status: 409,
        },
        DOCTOR_NOT_AVAILABLE: {
          message: "Doctor is not available on this day.",
          status: 409,
        },
        SLOT_NOT_AVAILABLE: {
          message: "Selected appointment slot is no longer available.",
          status: 409,
        },
      };

    if (errorResponses[errorCode]) {
      const result = errorResponses[errorCode];

      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: result.status },
      );
    }

    // Prisma serialization conflict
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking conflict. Please try again.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while booking appointment.",
      },
      { status: 500 },
    );
  }
}

// GET
export async function GET() {
  try {
    const { session, response } = await requireRole("CUSTOMER");

    if (response) return response;

    const appointments = await prisma.appointment.findMany({
      where: {
        customerId: session.user.id,
      },
      include: {
        doctor: true,
        service: true,
        business: {
          include: {
            locations: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const activeStatuses = [
      "BOOKED",
      "CONFIRMED",
      "CHECKED_IN",
      "IN_PROGRESS",
    ] as const;

    const activeAppointments = appointments.filter((appointment) =>
      activeStatuses.includes(
        appointment.status as (typeof activeStatuses)[number],
      ),
    );

    // Fetch queue appointments for the customer's active bookings
    const queueAppointments = activeAppointments.length
      ? await prisma.appointment.findMany({
          where: {
            status: {
              in: [...activeStatuses],
            },
            OR: activeAppointments.map((appointment) => ({
              doctorId: appointment.doctorId,
              appointmentDate: appointment.appointmentDate,
            })),
          },
          select: {
            id: true,
            doctorId: true,
            appointmentDate: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        })
      : [];

    // Get current time in India (24-hour format)
    const timeParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());

    const currentHour = Number(
      timeParts.find((part) => part.type === "hour")?.value ?? 0,
    );

    const currentMinute = Number(
      timeParts.find((part) => part.type === "minute")?.value ?? 0,
    );

    const currentTimeInMinutes = currentHour * 60 + currentMinute;

    const toMinutes = (time: string) => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const appointmentsWithQueue = appointments.map((appointment) => {
      if (
        !activeStatuses.includes(
          appointment.status as (typeof activeStatuses)[number],
        )
      ) {
        return {
          ...appointment,
          queuePosition: null,
          peopleAhead: null,
          estimatedWaitingMinutes: null,
        };
      }

      const earlierAppointments = queueAppointments.filter(
        (queueAppointment) =>
          queueAppointment.doctorId === appointment.doctorId &&
          queueAppointment.appointmentDate.getTime() ===
            appointment.appointmentDate.getTime() &&
          queueAppointment.startTime < appointment.startTime,
      );

      const peopleAhead = earlierAppointments.length;

      const estimatedWaitingMinutes = earlierAppointments.reduce(
        (total, queueAppointment) => {
          const start = toMinutes(queueAppointment.startTime);
          const end = toMinutes(queueAppointment.endTime);

          const duration = Math.max(0, end - start);

          if (queueAppointment.status === "IN_PROGRESS") {
            const remainingTime = Math.max(
              0,
              end - Math.max(currentTimeInMinutes, start),
            );

            return total + Math.min(duration, remainingTime);
          }

          return total + duration;
        },
        0,
      );

      return {
        ...appointment,
        queuePosition: peopleAhead + 1,
        peopleAhead,
        estimatedWaitingMinutes,
      };
    });

    return NextResponse.json({
      success: true,
      data: appointmentsWithQueue,
    });
  } catch (error) {
    console.error("GET_CUSTOMER_APPOINTMENTS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch appointments.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, response } = await requireRole("CUSTOMER");

    if (response) return response;

    const { searchParams } = new URL(request.url);
    const appointmentId = searchParams.get("appointmentId");

    if (!appointmentId) {
      return NextResponse.json(
        { success: false, message: "Appointment ID is required." },
        { status: 400 },
      );
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        customerId: session.user.id,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!appointment) {
      return NextResponse.json(
        { success: false, message: "Appointment not found." },
        { status: 404 },
      );
    }

    if (
  appointment.status !== "COMPLETED" &&
  appointment.status !== "CANCELLED"
) {
      return NextResponse.json(
        {
          success: false,
          message: "Only completed appointments can be deleted.",
        },
        { status: 400 },
      );
    }

    await prisma.appointment.delete({
      where: { id: appointment.id },
    });

    return NextResponse.json({
      success: true,
      message: "Completed appointment deleted successfully.",
    });
  } catch (error) {
    console.error("Delete appointment error:", error);

    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 },
    );
  }
}
