import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import {
  getDueAppointmentReminders,
  removeAppointmentReminder,
  claimAppointmentReminder,
} from "@/lib/appointment-reminders";
import { sendAppointmentReminderEmail } from "@/lib/mailer";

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

    const appointmentIds = await getDueAppointmentReminders();

    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const appointmentId of appointmentIds) {
      const claimed = await claimAppointmentReminder(appointmentId);

      if (!claimed) {
        continue;
      }

      const lockKey = `appointment:reminder:lock:${appointmentId}`;

      try {
        const appointment = await prisma.appointment.findUnique({
          where: { id: appointmentId },
          include: {
            customer: true,
            business: true,
            doctor: true,
            service: true,
          },
        });

        if (
          !appointment ||
          !["BOOKED", "CONFIRMED", "CHECKED_IN"].includes(
            appointment.status,
          )
        ) {
          await removeAppointmentReminder(appointmentId);
          skippedCount++;
          continue;
        }

        await sendAppointmentReminderEmail({
          email: appointment.customer.email,
          customerName: appointment.customer.name,
          businessName: appointment.business.name,
          serviceName: appointment.service.name,
          appointmentDate: appointment.appointmentDate.toLocaleDateString(
            "en-IN",
            { timeZone: "Asia/Kolkata" },
          ),
          startTime: appointment.startTime,
          appointmentType: "CLINIC",
          doctorName: appointment.doctor.name,
        });

        await removeAppointmentReminder(appointmentId);
        sentCount++;
      } catch (error) {
        failedCount++;
        console.error(
          `APPOINTMENT_REMINDER_ERROR (${appointmentId}):`,
          error,
        );
      } finally {
        await redis.del(lockKey);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Appointment reminders processed.",
      sentCount,
      skippedCount,
      failedCount,
    });
  } catch (error) {
    console.error("SEND_APPOINTMENT_REMINDERS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process appointment reminders.",
      },
      { status: 500 },
    );
  }
}
