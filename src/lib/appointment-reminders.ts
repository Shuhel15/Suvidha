import { redis } from "@/lib/redis";

const REMINDER_KEY = "appointment:reminders";


type QueueItem = {
  id: string;
  customerId: string;
  status: string;
  duration: number;
  updatedAt: Date;
};

type WaitingTimeResult = {
  id: string;
  customerId: string;
  estimatedWaitingMinutes: number;
  shouldNotify: boolean;
};

type ClinicQueueItem = {
  id: string;
  customerId: string;
  doctorId: string;
  startTime: string;
  endTime: string;
  status: string;
};


export async function scheduleAppointmentReminder(
  appointmentId: string,
  appointmentDate: Date,
) {
  const reminderTime = appointmentDate.getTime() - 20 * 60 * 1000;

  // Appointment is already too close or in the past.
  if (reminderTime <= Date.now()) {
    return false;
  }

  await redis.zadd(REMINDER_KEY, reminderTime, appointmentId);

  return true;
}

export async function getDueAppointmentReminders() {
  const now = Date.now();

  const appointmentIds = await redis.zrangebyscore(
    REMINDER_KEY,
    0,
    now,
    "LIMIT",
    0,
    50,
  );

  return appointmentIds;
}

export async function removeAppointmentReminder(appointmentId: string) {
  await redis.zrem(REMINDER_KEY, appointmentId);
}

export async function claimAppointmentReminder(appointmentId: string) {
  const lockKey = `appointment:reminder:lock:${appointmentId}`;

  const result = await redis.set(lockKey, "processing", "EX", 300, "NX");

  return result === "OK";
}

export function calculateWaitingTimes(
  items: QueueItem[],
  currentTime: Date = new Date(),
): WaitingTimeResult[] {
  const results: WaitingTimeResult[] = [];

  let waitingMinutes = 0;

  for (const item of items) {
    if (
      item.status === "COMPLETED" ||
      item.status === "CANCELLED" ||
      item.status === "SKIPPED" ||
      item.status === "NO_SHOW" ||
      item.status === "EXPIRED"
    ) {
      continue;
    }

    if (item.status === "IN_PROGRESS") {
      const elapsedMinutes = Math.floor(
        (currentTime.getTime() - item.updatedAt.getTime()) / 60000,
      );

      const remainingMinutes = Math.max(
        item.duration - elapsedMinutes,
        0,
      );

      waitingMinutes += remainingMinutes;
      continue;
    }

    if (
      item.status === "WAITING" ||
      item.status === "BOOKED" ||
      item.status === "CONFIRMED" ||
      item.status === "CHECKED_IN"
    ) {
      results.push({
        id: item.id,
        customerId: item.customerId,
        estimatedWaitingMinutes: waitingMinutes,
        shouldNotify: waitingMinutes <= 20,
      });

      waitingMinutes += item.duration;
    }
  }

  return results;
}

export async function claimQueueReminder(
  type: "SALON" | "CLINIC",
  itemId: string,
) {
  const key = `queue:reminder:lock:${type}:${itemId}`;

  const result = await redis.set(
    key,
    "processing",
    "EX",
    300,
    "NX",
  );

  return result === "OK";
}

export async function markQueueReminderSent(
  type: "SALON" | "CLINIC",
  itemId: string,
) {
  const key = `queue:reminder:sent:${type}:${itemId}`;

  await redis.set(key, "sent", "EX", 172800);
}

export async function hasQueueReminderBeenSent(
  type: "SALON" | "CLINIC",
  itemId: string,
) {
  const key = `queue:reminder:sent:${type}:${itemId}`;

  return (await redis.exists(key)) === 1;
}

export async function releaseQueueReminderLock(
  type: "SALON" | "CLINIC",
  itemId: string,
) {
  const key = `queue:reminder:lock:${type}:${itemId}`;

  await redis.del(key);
}


export function calculateClinicWaitingTimes(
  appointments: ClinicQueueItem[],
  currentTime: Date = new Date(),
) {
  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(currentTime);

  const currentHour = Number(
    timeParts.find((part) => part.type === "hour")?.value ?? 0,
  );

  const currentMinute = Number(
    timeParts.find((part) => part.type === "minute")?.value ?? 0,
  );

  const currentTimeInMinutes = currentHour * 60 + currentMinute;

  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  return appointments.map((appointment) => {
    const earlierAppointments = appointments.filter(
      (item) =>
        item.doctorId === appointment.doctorId &&
        item.startTime < appointment.startTime &&
        ["BOOKED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(
          item.status,
        ),
    );

    const estimatedWaitingMinutes = earlierAppointments.reduce(
      (total, item) => {
        const start = toMinutes(item.startTime);
        const end = toMinutes(item.endTime);
        const duration = Math.max(0, end - start);

        if (item.status === "IN_PROGRESS") {
          const remainingTime = Math.max(
            0,
            end - Math.max(currentTimeInMinutes, start),
          );

          return total + Math.min(duration, remainingTime);
        }

        return total + duration;
      },
      0,
    );

    const appointmentStart = toMinutes(appointment.startTime);

    const timeUntilAppointment = Math.max(
      0,
      appointmentStart - currentTimeInMinutes,
    );

    const actualWaitingMinutes = Math.max(
      estimatedWaitingMinutes,
      timeUntilAppointment,
    );

    return {
      id: appointment.id,
      customerId: appointment.customerId,
      estimatedWaitingMinutes: actualWaitingMinutes,
      shouldNotify:
        appointment.status !== "IN_PROGRESS" &&
        actualWaitingMinutes <= 20,
    };
  });
}


