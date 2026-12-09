
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateWaitingTimes,
   calculateClinicWaitingTimes,
  claimQueueReminder,
  hasQueueReminderBeenSent,
  markQueueReminderSent,
  releaseQueueReminderLock,
} from "@/lib/appointment-reminders";
import { sendQueueReminderEmail } from "@/lib/mailer";

const ACTIVE_QUEUE_STATUSES = ["WAITING", "IN_PROGRESS"] as const;

const ACTIVE_APPOINTMENT_STATUSES = [
  "BOOKED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
] as const;

function getIndiaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function GET(request: Request) {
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

  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  try {
    const now = new Date();
    const indiaDate = getIndiaDate();
    const queueDate = new Date(`${indiaDate}T00:00:00.000Z`);

    // Process one customer's reminder.
    async function processReminder(
      type: "SALON" | "CLINIC",
      item: {
        id: string;
        customerId: string;
        customerName: string;
        email: string;
        businessName: string;
        serviceName: string;
        estimatedWaitingMinutes: number;
        doctorName?: string;
      },
    ) {
      if (await hasQueueReminderBeenSent(type, item.id)) {
        skippedCount++;
        return;
      }

      const claimed = await claimQueueReminder(type, item.id);

      if (!claimed) {
        skippedCount++;
        return;
      }

      try {
        // Check again after acquiring the lock.
        if (await hasQueueReminderBeenSent(type, item.id)) {
          skippedCount++;
          return;
        }

        await sendQueueReminderEmail({
          email: item.email,
          customerName: item.customerName,
          businessName: item.businessName,
          serviceName: item.serviceName,
          estimatedWaitingMinutes: item.estimatedWaitingMinutes,
          queueType: type,
          doctorName: item.doctorName,
        });

        await markQueueReminderSent(type, item.id);
        sentCount++;
      } catch (error) {
        failedCount++;
        console.error(`QUEUE_REMINDER_ERROR (${item.id}):`, error);
      } finally {
        await releaseQueueReminderLock(type, item.id);
      }
    }

    // SALON QUEUES

    const queueSessions = await prisma.queueSession.findMany({
      where: {
        date: queueDate,
      },
      include: {
        business: {
          select: {
            name: true,
          },
        },
        tokens: {
          where: {
            status: {
              in: [...ACTIVE_QUEUE_STATUSES],
            },
          },
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            service: {
              select: {
                name: true,
                duration: true,
              },
            },
          },
          orderBy: {
            tokenNumber: "asc",
          },
        },
      },
    });

    for (const queueSession of queueSessions) {
      const items = queueSession.tokens.map((token) => ({
        id: token.id,
        customerId: token.customerId,
        status: token.status,
        duration: token.service.duration,
        updatedAt: token.updatedAt,
      }));

      const waitingResults = calculateWaitingTimes(items, now);

      for (const result of waitingResults) {
        if (!result.shouldNotify) continue;

        const token = queueSession.tokens.find(
          (item) => item.id === result.id,
        );

        if (!token) continue;

        await processReminder("SALON", {
          id: token.id,
          customerId: token.customerId,
          customerName: token.customer.name,
          email: token.customer.email,
          businessName: queueSession.business.name,
          serviceName: token.service.name,
          estimatedWaitingMinutes: result.estimatedWaitingMinutes,
        });
      }
    }

    //CLINIC APPOINTMENTS

    const appointments = await prisma.appointment.findMany({
      where: {
        appointmentDate: queueDate,
        status: {
          in: [...ACTIVE_APPOINTMENT_STATUSES],
        },
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        business: {
          select: {
            name: true,
          },
        },
        doctor: {
          select: {
            id: true,
            name: true,
          },
        },
        service: {
          select: {
            name: true,
            duration: true,
          },
        },
      },
      orderBy: {
        startTime: "asc",
      },
    });

    // Each doctor has a separate appointment queue.
    const doctorGroups = new Map<string, typeof appointments>();

    for (const appointment of appointments) {
      const group = doctorGroups.get(appointment.doctorId) ?? [];

      group.push(appointment);
      doctorGroups.set(appointment.doctorId, group);
    }

    for (const doctorAppointments of doctorGroups.values()) {
      const items = doctorAppointments.map((appointment) => ({
        id: appointment.id,
        customerId: appointment.customerId,
        doctorId: appointment.doctorId,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        status: appointment.status,
      }));

      const waitingResults = calculateClinicWaitingTimes(items, now);

      for (const result of waitingResults) {
        if (!result.shouldNotify) continue;

        const appointment = doctorAppointments.find(
          (item) => item.id === result.id,
        );

        if (!appointment) continue;

        await processReminder("CLINIC", {
          id: appointment.id,
          customerId: appointment.customerId,
          customerName: appointment.customer.name,
          email: appointment.customer.email,
          businessName: appointment.business.name,
          serviceName: appointment.service.name,
          estimatedWaitingMinutes: result.estimatedWaitingMinutes,
          doctorName: appointment.doctor.name,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Queue reminders processed.",
      sentCount,
      skippedCount,
      failedCount,
    });
  } catch (error) {
    console.error("SEND_QUEUE_REMINDERS_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process queue reminders.",
        debugError:
          error instanceof Error ? error.message : "Unknown error",
        sentCount,
        skippedCount,
        failedCount,
      },
      { status: 500 },
    );
  }
}
