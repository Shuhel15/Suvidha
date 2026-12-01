
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { doctorAvailabilitySchema } from "@/validations/doctor-availability.validation";

export async function POST(request: Request) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const body = await request.json();

    const validation = doctorAvailabilitySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid availability details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Verify doctor belongs to the logged-in owner's clinic
    const doctor = await prisma.doctor.findFirst({
      where: {
        id: data.doctorId,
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

    // Save or update weekly schedules
    const schedules = await prisma.$transaction(
      data.schedules.map((schedule) =>
        prisma.doctorAvailability.upsert({
          where: {
            doctorId_dayOfWeek: {
              doctorId: doctor.id,
              dayOfWeek: schedule.dayOfWeek,
            },
          },
          update: {
            startTime: schedule.startTime ?? "",
            endTime: schedule.endTime ?? "",
            isAvailable: schedule.isAvailable,
          },
          create: {
            doctorId: doctor.id,
            dayOfWeek: schedule.dayOfWeek,
            startTime: schedule.startTime ?? "",
            endTime: schedule.endTime ?? "",
            isAvailable: schedule.isAvailable,
          },
        })
      )
    );

    return NextResponse.json(
      {
        success: true,
        message: "Doctor availability saved successfully.",
        data: { schedules },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("SAVE_DOCTOR_AVAILABILITY_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while saving availability.",
      },
      { status: 500 }
    );
  }
}


export async function GET(request: Request) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const { searchParams } = new URL(request.url);
    const doctorId = searchParams.get("doctorId");

    if (!doctorId) {
      return NextResponse.json(
        {
          success: false,
          message: "Doctor ID is required.",
        },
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

    const schedules = await prisma.doctorAvailability.findMany({
      where: {
        doctorId: doctor.id,
      },
      orderBy: {
        dayOfWeek: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      data: { schedules },
    });
  } catch (error) {
    console.error("GET_DOCTOR_AVAILABILITY_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while fetching availability.",
      },
      { status: 500 }
    );
  }
}
