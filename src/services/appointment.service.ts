
type TimeSlot = {
  startTime: string;
  endTime: string;
};

export function generateTimeSlots(
  startTime: string,
  endTime: string,
  duration: number
): TimeSlot[] {
  if (duration <= 0) {
    throw new Error("Duration must be greater than zero.");
  }

  const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const minutesToTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return `${String(hours).padStart(2, "0")}:${String(
      remainingMinutes
    ).padStart(2, "0")}`;
  };

  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > 1439 ||
    start >= end
  ) {
    throw new Error("Invalid availability time range.");
  }

  const slots: TimeSlot[] = [];

  for (
    let currentTime = start;
    currentTime + duration <= end;
    currentTime += duration
  ) {
    slots.push({
      startTime: minutesToTime(currentTime),
      endTime: minutesToTime(currentTime + duration),
    });
  }

  return slots;
}



type BookedAppointment = {
  startTime: string;
  endTime: string;
};

export function getAvailableSlots(
  slots: TimeSlot[],
  bookedAppointments: BookedAppointment[]
): TimeSlot[] {
  return slots.filter((slot) => {
    const isBooked = bookedAppointments.some((appointment) => {
      return (
        slot.startTime < appointment.endTime &&
        slot.endTime > appointment.startTime
      );
    });

    return !isBooked;
  });
}
