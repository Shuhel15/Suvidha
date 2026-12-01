import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateTimeSlots,
  getAvailableSlots,
} from "@/services/appointment.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const doctorId = searchParams.get("doctorId");
    const serviceId = searchParams.get("serviceId");
    const date = searchParams.get("date");

    if (!doctorId || !serviceId || !date) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor ID, Service ID and date are required.",
        },
        { status: 400 },
      );
    }

    // Validate date
    const appointmentDate = new Date(`${date}T00:00:00.000Z`);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(appointmentDate.getTime()) ||
      appointmentDate.toISOString().slice(0, 10) !== date
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment date.",
        },
        { status: 400 },
      );
    }

    // Get doctor and service
    const [doctor, service] = await Promise.all([
      prisma.doctor.findUnique({
        where: {
          id: doctorId,
        },
        select: {
          id: true,
          isActive: true,
          businessId: true,
        },
      }),

      prisma.service.findFirst({
        where: {
          id: serviceId,
          isActive: true,
          business: {
            is: {
              category: "CLINIC",
            },
          },
        },
        select: {
          id: true,
          duration: true,
          businessId: true,
        },
      }),
    ]);

    if (!doctor || !service || !service.duration || service.duration <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor or service not found.",
        },
        { status: 404 },
      );
    }

    // Ensure doctor and service belong to the same clinic
    const doctorBusiness = await prisma.doctor.findFirst({
      where: {
        id: doctor.id,
        businessId: service.businessId,
      },
      select: {
        id: true,
      },
    });

    if (!doctorBusiness) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor and service do not belong to the same clinic.",
        },
        { status: 400 },
      );
    }

    // Convert date into Monday = 1, Sunday = 7
    const dayOfWeek = appointmentDate.getUTCDay() || 7;

    // Check doctor leave
    const doctorLeave = await prisma.doctorLeave.findUnique({
      where: {
        doctorId_date: {
          doctorId: doctor.id,
          date: appointmentDate,
        },
      },
    });

    if (doctorLeave) {
      return NextResponse.json({
        success: true,
        data: {
          doctorId: doctor.id,
          serviceId: service.id,
          date,
          slots: [],
        },
        message: "Doctor is on leave on this date.",
      });
    }
    // Get doctor's availability for selected day
    const availability = await prisma.doctorAvailability.findUnique({
      where: {
        doctorId_dayOfWeek: {
          doctorId: doctor.id,
          dayOfWeek,
        },
      },
    });

    if (!availability || !availability.isAvailable) {
      return NextResponse.json({
        success: true,
        data: { slots: [] },
        message: "Doctor is not available on this day.",
      });
    }

    // Generate all possible slots
    const allSlots = generateTimeSlots(
      availability.startTime,
      availability.endTime,
      service.duration,
    );

    // Fetch existing appointments
    const bookedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId: doctor.id,
        appointmentDate,
        status: {
          in: ["BOOKED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"],
        },
      },
      select: {
        startTime: true,
        endTime: true,
      },
    });

    // Remove overlapping slots
    const availableSlots = getAvailableSlots(allSlots, bookedAppointments);

    return NextResponse.json({
      success: true,
      data: {
        doctorId: doctor.id,
        serviceId: service.id,
        date,
        slots: availableSlots,
      },
    });
  } catch (error) {
    console.error("GET_APPOINTMENT_SLOTS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while fetching appointment slots.",
      },
      { status: 500 },
    );
  }
}
