
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) {
      return response;
    }

    // Find owner's clinic businesses
    const businesses = await prisma.business.findMany({
      where: {
        ownerId: session.user.id,
        category: "CLINIC",
      },
      select: {
        id: true,
      },
    });

    if (businesses.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No clinic business found.",
        },
        { status: 404 }
      );
    }

    const businessIds = businesses.map((business) => business.id);

    // Fetch clinic appointments
    const appointments = await prisma.appointment.findMany({
      where: {
        businessId: {
          in: businessIds,
        },
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        doctor: true,
        service: true,
        business: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        {
          appointmentDate: "desc",
        },
        {
          startTime: "asc",
        },
      ],
    });

    return NextResponse.json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (error) {
    console.error("GET_OWNER_APPOINTMENTS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch appointments.",
      },
      { status: 500 }
    );
  }
}
