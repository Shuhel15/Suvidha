
"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  UserRound,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";

type Doctor = {
  id: string;
  name: string;
  specialization: string;
  qualification: string | null;
  experience: number | null;
  consultationFee: number;
};

type Service = {
  id: string;
  name: string;
  price: number;
  duration: number;
};

type TimeSlot = {
  startTime: string;
  endTime: string;
};

type Props = {
  businessId: string;
  services: Service[];
};

export default function ClinicAppointmentBooking({
  businessId,
  services,
}: Props) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchDoctors() {
      try {
        const response = await fetch(
          `/api/businesses/${businessId}/doctors`
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Failed to load doctors.");
        }

        setDoctors(result.data || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load doctors."
        );
      } finally {
        setLoadingDoctors(false);
      }
    }

    fetchDoctors();
  }, [businessId]);

  useEffect(() => {
    async function fetchSlots() {
      if (!doctorId || !serviceId || !date) {
        setSlots([]);
        return;
      }

      setLoadingSlots(true);
      setSelectedSlot("");
      setError("");
      setMessage("");

      try {
        const params = new URLSearchParams({
          doctorId,
          serviceId,
          date,
        });

        const response = await fetch(
          `/api/customer/appointments/slots?${params.toString()}`
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Failed to load slots.");
        }

        setSlots(result.data.slots || []);
        setMessage(result.message || "");
      } catch (err) {
        setSlots([]);
        setError(
          err instanceof Error ? err.message : "Failed to load slots."
        );
      } finally {
        setLoadingSlots(false);
      }
    }

    fetchSlots();
  }, [doctorId, serviceId, date]);

  async function handleBooking() {
    if (!doctorId || !serviceId || !date || !selectedSlot) {
      setError("Please select all appointment details.");
      return;
    }

    setBooking(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/customer/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctorId,
          serviceId,
          date,
          startTime: selectedSlot,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Appointment booking failed.");
      }
      toast.success("Appointment booked successfully!");
      setMessage("Appointment booked successfully!");
      setSelectedSlot("");
      setSlots((previous) =>
        previous.filter((slot) => slot.startTime !== selectedSlot)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Appointment booking failed."
      );
    } finally {
      setBooking(false);
    }
  }

  const today = new Date();
  const minDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  function formatTime(time: string) {
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const formattedHours = hours % 12 || 12;

    return `${formattedHours}:${String(minutes).padStart(2, "0")} ${period}`;
  }

  return (
    <section className="mt-10 rounded-3xl border border-black/[0.07] bg-white/80 p-5 shadow-[0_14px_40px_rgba(84,46,16,0.05)] sm:p-7">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.18em] text-[#B11226]">
          Clinic appointments
        </p>
        <h2 className="mt-2 text-2xl font-black text-black/80">
          Book your consultation
        </h2>
        <p className="mt-2 text-sm text-black/50">
          Choose a doctor, service and convenient appointment time.
        </p>
      </div>

      <div className="mt-7">
        <h3 className="mb-4 flex items-center gap-2 text-base font-black text-black/75">
          <UserRound size={18} className="text-[#B11226]" />
          Select a doctor
        </h3>

        {loadingDoctors ? (
          <div className="flex items-center gap-2 py-6 text-sm text-black/50">
            <Loader2 size={18} className="animate-spin" />
            Loading doctors...
          </div>
        ) : doctors.length === 0 ? (
          <p className="rounded-xl bg-black/3 p-4 text-sm text-black/50">
            No active doctors are available.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {doctors.map((doctor) => (
              <button
                key={doctor.id}
                type="button"
                onClick={() => setDoctorId(doctor.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  doctorId === doctor.id
                    ? "border-[#B11226] bg-[#B11226]/5 ring-1 ring-[#B11226]/20"
                    : "border-black/8 bg-white hover:border-[#B11226]/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-black text-black/75">
                      Dr. {doctor.name}
                    </h4>
                    <p className="mt-1 text-sm font-semibold text-[#B11226]">
                      {doctor.specialization}
                    </p>
                  </div>

                  {doctorId === doctor.id && (
                    <CheckCircle2
                      size={19}
                      className="shrink-0 text-[#B11226]"
                    />
                  )}
                </div>

                {doctor.qualification && (
                  <p className="mt-3 text-xs text-black/50">
                    {doctor.qualification}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-black/5 pt-3 text-xs font-bold text-black/55">
                  <span>
                    {doctor.experience != null
                      ? `${doctor.experience} years experience`
                      : "Experience not specified"}
                  </span>
                  <span>₹{doctor.consultationFee}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-bold text-black/65">
            Select service
          </label>
          <select
            value={serviceId}
            onChange={(event) => setServiceId(event.target.value)}
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-[#B11226]"
          >
            <option value="">Choose a service</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} — ₹{service.price} ({service.duration} min)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-bold text-black/65">
            Appointment date
          </label>
          <input
            type="date"
            min={minDate}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-[#B11226]"
          />
        </div>
      </div>

      <div className="mt-7">
        <h3 className="mb-4 flex items-center gap-2 text-base font-black text-black/75">
          <Clock3 size={18} className="text-[#B11226]" />
          Available time slots
        </h3>

        {!doctorId || !serviceId || !date ? (
          <p className="text-sm text-black/45">
            Select a doctor, service and date to see available slots.
          </p>
        ) : loadingSlots ? (
          <div className="flex items-center gap-2 py-4 text-sm text-black/50">
            <Loader2 size={18} className="animate-spin" />
            Finding available slots...
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-xl bg-black/3 p-4 text-sm text-black/50">
            No available slots for this date. Please try another date.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {slots.map((slot) => (
              <button
                key={slot.startTime}
                type="button"
                onClick={() => setSelectedSlot(slot.startTime)}
                className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                  selectedSlot === slot.startTime
                    ? "border-[#B11226] bg-[#B11226] text-white"
                    : "border-black/10 bg-white text-black/65 hover:border-[#B11226]"
                }`}
              >
                {formatTime(slot.startTime)}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={handleBooking}
        disabled={booking || !selectedSlot}
        className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#B11226] px-5 py-3.5 text-sm font-black text-white transition hover:bg-[#941020] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {booking ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            Booking appointment...
          </>
        ) : (
          <>
            <CalendarDays size={18} />
            Confirm appointment
          </>
        )}
      </button>
    </section>
  );
}
