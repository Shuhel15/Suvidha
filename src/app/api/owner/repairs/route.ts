import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { updateRepairJobSchema } from "@/validations/repair.validation";
import { sendRepairReadyEmail } from "@/lib/mailer";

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
        { status: 400 },
      );
    }

    const business = await prisma.business.findFirst({
      where: {
        id: businessId,
        ownerId: session.user.id,
        category: "REPAIR",
      },
      select: {
        id: true,
        name: true,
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

    //Fetch Repair jobs
    const repairJobs = await prisma.repairJob.findMany({
      where: {
        businessId: business.id,
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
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
        business,
        repairJobs,
      },
    });
  } catch (error) {
    console.error("Owner Repairs GET Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Somthing went wrong.",
      },
      { status: 500 },
    );
  }
}

//For updating status
export async function PATCH(request: Request) {
  try {
    // Verify owner authentication
    const { session, response } = await requireRole("BUSINESS_OWNER");

    if (response) return response;

    // Validate request body
    const body = await request.json();
    const validation = updateRepairJobSchema.safeParse(body);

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

    const { jobId, status, finalCost } = validation.data;

    // Find repair job belonging to this owner
    const repairJob = await prisma.repairJob.findFirst({
      where: {
        id: jobId,
        business: {
          ownerId: session.user.id,
          category: "REPAIR",
        },
      },
    });

    if (!repairJob) {
      return NextResponse.json(
        {
          success: false,
          message: "Repair job not found or access denied.",
        },
        { status: 404 },
      );
    }

    // Check allowed status transitions
    const allowedTransitions: Record<string, string[]> = {
      RECEIVED: ["DIAGNOSING", "CANCELLED"],
      DIAGNOSING: ["IN_REPAIR", "CANCELLED"],
      IN_REPAIR: ["READY_FOR_PICKUP", "CANCELLED"],
      READY_FOR_PICKUP: ["COLLECTED"],
    };

    if (!allowedTransitions[repairJob.status]?.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot change status from ${repairJob.status} to ${status}.`,
        },
        { status: 400 },
      );
    }

    // Update job safely
    const result = await prisma.repairJob.updateMany({
      where: {
        id: jobId,
        status: repairJob.status,
        business: {
          ownerId: session.user.id,
          category: "REPAIR",
        },
      },
      data: {
        status,
        ...(finalCost !== undefined ? { finalCost } : {}),
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Repair status has changed. Please refresh.",
        },
        { status: 409 },
      );
    }

    // Fetch updated job
    const updatedJob = await prisma.repairJob.findUnique({
      where: {
        id: jobId,
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        service: {
          select: {
            id: true,
            name: true,
          },
        },
        business: {
          select: {
            name: true,
          },
        },
      },
    });

    if (status === "READY_FOR_PICKUP" && updatedJob?.customer.email) {
      try {
        await sendRepairReadyEmail({
          email: updatedJob.customer.email,
          customerName: updatedJob.customer.name,
          businessName: updatedJob.business.name,
        });
      } catch (emailError) {
        console.error("Repair ready email failed:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Repair status updated successfully.",
      data: updatedJob,
    });
  } catch (error) {
    console.error("Owner repair PATCH API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
      },
      { status: 500 },
    );
  }
}
