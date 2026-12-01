
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createServiceSchema = z.object({
  businessId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  description: z.string().optional(),
  price: z.number().min(0),
  duration: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    const body = await request.json();
    const validation = createServiceSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid service details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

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

    const service = await prisma.service.create({
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        duration: data.duration,
        businessId: business.id,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Service created successfully.",
        data: { service },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE_SERVICE_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while creating service.",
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

    const services = await prisma.service.findMany({
      where: {
        businessId: business.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      data: { services },
    });
  } catch (error) {
    console.error("GET_SERVICES_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while fetching services.",
      },
      { status: 500 }
    );
  }
}
