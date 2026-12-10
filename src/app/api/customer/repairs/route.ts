import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { createRepairJobSchema } from "@/validations/repair.validation";

export async function POST(request: Request) {
  try {
    const { session, response } = await requireRole("CUSTOMER");

    if (response) return response;

    const body = await request.json();
    const validation = createRepairJobSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request data.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { businessId, serviceId } = validation.data;

    // Verify repair business
    const business = await prisma.business.findFirst({
      where: {
        id: businessId,
        category: "REPAIR",
      },
      select: {
        id: true,
      },
    });

    if (!business) {
      return NextResponse.json(
        {
          success: false,
          message: "Repair business not found.",
        },
        { status: 404 },
      );
    }

    // Verify selected service
    const service = await prisma.service.findFirst({
      where: {
        id: serviceId,
        businessId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!service) {
      return NextResponse.json(
        {
          success: false,
          message: "Service not found or unavailable.",
        },
        { status: 404 },
      );
    }

    // Generate job number and create job atomically
    const repairJob = await prisma.$transaction(async (tx) => {
      const counter = await tx.repairJobCounter.upsert({
        where: {
          businessId,
        },
        update: {
          lastJobNumber: {
            increment: 1,
          },
        },
        create: {
          businessId,
          lastJobNumber: 1,
        },
        select: {
          lastJobNumber: true,
        },
      });

      return tx.repairJob.create({
        data: {
          jobNumber: counter.lastJobNumber,
          customerId: session.user.id,
          businessId,
          serviceId,
        },
        select: {
          id: true,
          jobNumber: true,
          status: true,
          createdAt: true,
          service: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        success: true,
        message: "Repair job created successfully.",
        data: repairJob,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Repair API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
      },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    // 1. Verify customer authentication
    const { session, response } = await requireRole("CUSTOMER");

    if (response) return response;

    // 2. Fetch only logged-in customer's repair jobs
    const repairJobs = await prisma.repairJob.findMany({
      where: {
        customerId: session.user.id,
      },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            phone: true,
            locations: {
              take: 1,
              select: {
                addressLine: true,
                area: true,
                city: true,
                state: true,
                postalCode: true,
              },
            },
          },
        },
        service: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        repairJobs,
      },
    });
  } catch (error) {
    console.error("Customer repair GET API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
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
    const repairJobId = searchParams.get("repairJobId");

    if (!repairJobId) {
      return NextResponse.json(
        { success: false, message: "Repair job ID is required." },
        { status: 400 },
      );
    }

    const repairJob = await prisma.repairJob.findFirst({
      where: {
        id: repairJobId,
        customerId: session.user.id,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!repairJob) {
      return NextResponse.json(
        { success: false, message: "Repair job not found." },
        { status: 404 },
      );
    }

    if (repairJob.status !== "COLLECTED" && repairJob.status !== "CANCELLED") {
      return NextResponse.json(
        {
          success: false,
          message: "Only collected repair jobs can be deleted.",
        },
        { status: 400 },
      );
    }

    await prisma.repairJob.delete({
      where: { id: repairJob.id },
    });

    return NextResponse.json({
      success: true,
      message: "Repair record deleted successfully.",
    });
  } catch (error) {
    console.error("Delete repair job error:", error);

    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 },
    );
  }
}
