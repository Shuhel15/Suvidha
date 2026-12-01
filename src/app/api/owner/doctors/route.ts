
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  createDoctorSchema,
  updateDoctorSchema,
} from "@/validations/doctor.validation";

export async function POST(request: Request) {
  try {
    // Check business owner authentication
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const body = await request.json();

    const validation = createDoctorSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid doctor details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Verify business ownership and category
    const business = await prisma.business.findFirst({
      where: {
        id: data.businessId,
        ownerId: session.user.id,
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
          message: "Clinic not found or access denied.",
        },
        { status: 404 }
      );
    }

    // Create doctor
    const doctor = await prisma.doctor.create({
      data: {
        businessId: business.id,
        name: data.name,
        specialization: data.specialization,
        qualification: data.qualification,
        experience: data.experience,
        consultationFee: data.consultationFee,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Doctor added successfully.",
        data: { doctor },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE_DOCTOR_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while adding doctor.",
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
    const businessId = searchParams.get("businessId");

    if (!businessId) {
      return NextResponse.json(
        {
          success: false,
          message: "Business ID is required.",
        },
        { status: 400 }
      );
    }

    const business = await prisma.business.findFirst({
      where: {
        id: businessId,
        ownerId: session.user.id,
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
          message: "Clinic not found or access denied.",
        },
        { status: 404 }
      );
    }

    const doctors = await prisma.doctor.findMany({
      where: {
        businessId: business.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      data: { doctors },
    });
  } catch (error) {
    console.error("GET_DOCTORS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while fetching doctors.",
      },
      { status: 500 }
    );
  }
}

//Update doctor details

export async function PATCH(request: Request) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const body = await request.json();

    const validation = updateDoctorSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid doctor details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    const doctor = await prisma.doctor.findFirst({
      where: {
        id: data.doctorId,
        business: {
          ownerId: session.user.id,
          category: "CLINIC",
        },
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

    const updatedDoctor = await prisma.doctor.update({
      where: {
        id: doctor.id,
      },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.specialization !== undefined && {
          specialization: data.specialization,
        }),
        ...(data.qualification !== undefined && {
          qualification: data.qualification,
        }),
        ...(data.experience !== undefined && {
          experience: data.experience,
        }),
        ...(data.consultationFee !== undefined && {
          consultationFee: data.consultationFee,
        }),
        ...(data.isActive !== undefined && {
          isActive: data.isActive,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Doctor updated successfully.",
      data: { doctor: updatedDoctor },
    });
  } catch (error) {
    console.error("UPDATE_DOCTOR_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while updating doctor.",
      },
      { status: 500 }
    );
  }
}

