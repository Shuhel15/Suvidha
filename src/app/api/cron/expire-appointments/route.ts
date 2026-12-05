
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;

    if (
      !cronSecret ||
      request.headers.get("authorization") !== `Bearer ${cronSecret}`
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    // Get today's date in Indian Standard Time
    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const year = dateParts.find((part) => part.type === "year")!.value;
    const month = dateParts.find((part) => part.type === "month")!.value;
    const day = dateParts.find((part) => part.type === "day")!.value;

    const today = new Date(`${year}-${month}-${day}T00:00:00.000Z`);

    const result = await prisma.appointment.updateMany({
      where: {
        appointmentDate: {
          lt: today,
        },
        status: {
          in: ["BOOKED", "CONFIRMED", "CHECKED_IN"],
        },
      },
      data: {
        status: "EXPIRED",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Expired appointments updated successfully.",
      expiredCount: result.count,
    });
  } catch (error) {
    console.error("EXPIRE_APPOINTMENTS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to expire appointments.",
      },
      { status: 500 },
    );
  }
}
