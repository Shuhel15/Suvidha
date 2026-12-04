
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const { businessId } = await params;

    const business = await prisma.business.findFirst({
      where: {
        id: businessId,
        category: "CLINIC",
      },
      select: {
        id: true,
      },
    });

    if (!business) {
      return NextResponse.json(
        {
          success: false,
          message: "Clinic not found.",
        },
        { status: 404 }
      );
    }

    const doctors = await prisma.doctor.findMany({
      where: {
        businessId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        specialization: true,
        qualification: true,
        experience: true,
        consultationFee: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      count: doctors.length,
      data: doctors,
    });
  } catch (error) {
    console.error("GET_PUBLIC_DOCTORS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch doctors.",
      },
      { status: 500 }
    );
  }
}
