"use client";

import { useSession, signOut } from "next-auth/react";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Clock3,
  LogOut,
  MapPin,
  Scissors,
  Stethoscope,
  Timer,
  Users,
  Wrench,
  X,
  Trash2,
} from "lucide-react";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { staggerContainer, springItem } from "../layout/animation";

type QueueToken = {
  id: string;
  tokenNumber: number;
  status: "WAITING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "SKIPPED";
  queuePosition?: number | "Serving";
  peopleAhead?: number;
  estimatedWaitMinutes?: number;
  createdAt: string;
  session: {
    date: string;
    business: {
      id: string;
      name: string;
      category: string;
      locations: {
        area: string | null;
        city: string;
        addressLine: string;
      }[];
    };
  };
  service: {
    id: string;
    name: string;
    duration: number;
  };
};

type QueueResponse = {
  activeTokens: QueueToken[];
  pastTokens: QueueToken[];
};

type RepairJob = {
  id: string;
  jobNumber: number;
  status:
  | "RECEIVED"
  | "DIAGNOSING"
  | "IN_REPAIR"
  | "READY_FOR_PICKUP"
  | "COLLECTED"
  | "CANCELLED";
  createdAt: string;
  itemName: string | null;
  issue: string | null;
  business: {
    id: string;
    name: string;
    phone: string;
    locations: {
      addressLine: string;
      area: string | null;
      city: string;
      state: string;
      postalCode: string;
    }[];
  };
  service: {
    id: string;
    name: string;
  } | null;
};

type ClinicAppointment = {
  id: string;
  createdAt: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status:
  | "BOOKED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "EXPIRED";
  queuePosition: number | null;
  peopleAhead: number | null;
  estimatedWaitingMinutes: number | null;
  doctor: {
    id: string;
    name: string;
    specialization: string;
  };
  service: {
    id: string;
    name: string;
    price: number;
    duration: number;
  };
  business: {
    id: string;
    name: string;
    phone: string;
    locations: {
      area: string | null;
      city: string;
      addressLine: string;
    }[];
  };
};

const repairStatusSteps = [
  { status: "RECEIVED", label: "Received" },
  { status: "DIAGNOSING", label: "Diagnosing" },
  { status: "IN_REPAIR", label: "In Repair" },
  { status: "READY_FOR_PICKUP", label: "Ready for Pickup" },
  { status: "COLLECTED", label: "Collected" },
];

const categories = [
  { id: "ALL", label: "All Bookings", icon: CalendarCheck },
  { id: "SALON", label: "Salon", icon: Scissors },
  { id: "CLINIC", label: "Clinic", icon: Stethoscope },
  { id: "REPAIR", label: "Repair", icon: Wrench },
];

const statusStyles: Record<QueueToken["status"], string> = {
  WAITING: "border-amber-200 bg-amber-50 text-amber-800",
  IN_PROGRESS: "border-sky-200 bg-sky-50 text-sky-800",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  CANCELLED: "border-rose-200 bg-rose-50 text-rose-800",
  SKIPPED: "border-stone-200 bg-stone-100 text-stone-700",
};

const clinicAppointmentStatusStyles: Record<
  ClinicAppointment["status"],
  string
> = {
  BOOKED: "border-sky-200 bg-sky-50 text-sky-800",
  CONFIRMED: "border-sky-200 bg-sky-50 text-sky-800",
  CHECKED_IN: "border-blue-200 bg-blue-50 text-blue-800",
  IN_PROGRESS: "border-amber-200 bg-amber-50 text-amber-800",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  CANCELLED: "border-rose-200 bg-rose-50 text-rose-800",
  NO_SHOW: "border-stone-200 bg-stone-100 text-stone-700",
  EXPIRED: "border-stone-200 bg-stone-100 text-stone-700",
};

const repairCardStatusStyles: Record<RepairJob["status"], string> = {
  RECEIVED: "border-amber-200 bg-amber-50 text-amber-800",
  DIAGNOSING: "border-sky-200 bg-sky-50 text-sky-800",
  IN_REPAIR: "border-[#B11226]/20 bg-[#B11226]/10 text-[#8f0e1e]",
  READY_FOR_PICKUP: "border-emerald-200 bg-emerald-50 text-emerald-800",
  COLLECTED: "border-stone-200 bg-stone-100 text-stone-700",
  CANCELLED: "border-rose-200 bg-rose-50 text-rose-800",
};

export default function CustomerDashboardComp() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [activeTokens, setActiveTokens] = useState<QueueToken[]>([]);
  const [pastTokens, setPastTokens] = useState<QueueToken[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingError, setBookingError] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<QueueToken | null>(
    null,
  );
  const [selectedClinicAppointment, setSelectedClinicAppointment] =
    useState<ClinicAppointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState<
    string | null
  >(null);
  const [clinicCancelError, setClinicCancelError] = useState("");
  const [repairJobs, setRepairJobs] = useState<RepairJob[]>([]);
  const [repairLoading, setRepairLoading] = useState(true);
  const [repairError, setRepairError] = useState("");
  const [clinicAppointments, setClinicAppointments] = useState<
    ClinicAppointment[]
  >([]);
  const [clinicLoading, setClinicLoading] = useState(true);
  const [clinicError, setClinicError] = useState("");
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  const { data: session } = useSession();

  useEffect(() => {
    let ignore = false;
    let isFetching = false;
    let isFetchingClinic = false;
    let isFetchingRepair = false;

    // Bookings fetching
    async function loadBookings(initialLoad = false) {
      if (isFetching) return;

      isFetching = true;

      try {
        const response = await fetch("/api/customer/queue/status", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to fetch bookings.");
        }

        const data: QueueResponse = result.data;

        if (!ignore) {
          setActiveTokens(data.activeTokens);
          setPastTokens(data.pastTokens);
          setBookingError("");

          setSelectedBooking((current) => {
            if (!current) return null;

            const latestBooking = [
              ...data.activeTokens,
              ...data.pastTokens,
            ].find((booking) => booking.id === current.id);

            return latestBooking ?? current;
          });
        }
      } catch (error) {
        if (!ignore) {
          setBookingError(
            error instanceof Error ? error.message : "Unable to load bookings.",
          );
        }
      } finally {
        isFetching = false;

        if (!ignore && initialLoad) {
          setBookingsLoading(false);
        }
      }
    }

    // Repair Jobs fetching
    async function loadRepairJobs(initialLoad = false) {
      if (isFetchingRepair) return;

      isFetchingRepair = true;

      try {
        const response = await fetch("/api/customer/repairs", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to fetch repair jobs.");
        }

        if (!ignore) {
          setRepairJobs(result.data.repairJobs);
          setRepairError("");
        }
      } catch (error) {
        if (!ignore) {
          console.error("REPAIR_JOBS_ERROR:", error);
          setRepairError(
            error instanceof Error
              ? error.message
              : "Unable to load repair jobs.",
          );
        }
      } finally {
        isFetchingRepair = false;

        if (!ignore && initialLoad) {
          setRepairLoading(false);
        }
      }
    }

    // Clinic Appointments fetching
    const loadClinicAppointments = async () => {
      if (isFetchingClinic) return;

      isFetchingClinic = true;

      try {
        const response = await fetch("/api/customer/appointments", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load appointments.");
        }

        if (!ignore) {
          setClinicAppointments(result.data);
          setSelectedClinicAppointment((current) => {
            if (!current) return null;

            return (
              result.data.find(
                (appointment: ClinicAppointment) =>
                  appointment.id === current.id,
              ) ?? current
            );
          });
          setClinicError("");
        }
      } catch (error) {
        if (!ignore) {
          console.error("CLINIC_APPOINTMENTS_ERROR:", error);
          setClinicError(
            error instanceof Error
              ? error.message
              : "Failed to load clinic appointments.",
          );
        }
      } finally {
        isFetchingClinic = false;

        if (!ignore) {
          setClinicLoading(false);
        }
      }
    };

    // Initial API call
    loadBookings(true);
    loadRepairJobs(true);
    loadClinicAppointments();

    // Refresh every 5 seconds
    const intervalId = window.setInterval(() => {
      loadBookings();
      loadRepairJobs();
      loadClinicAppointments();
    }, 5000);

    return () => {
      ignore = true;
      window.clearInterval(intervalId);
    };
  }, []);

  const allBookings = [...activeTokens, ...pastTokens];

  const sortedBookings = [
    ...allBookings.map((booking) => ({
      type: "BOOKING" as const,
      createdAt: booking.createdAt,
      data: booking,
    })),

    ...clinicAppointments.map((appointment) => ({
      type: "CLINIC" as const,
      createdAt: appointment.createdAt,
      data: appointment,
    })),

    ...repairJobs.map((job) => ({
      type: "REPAIR" as const,
      createdAt: job.createdAt,
      data: job,
    })),
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const filteredSortedBookings = sortedBookings.filter((item) => {
    if (selectedCategory === "ALL") return true;

    if (item.type === "BOOKING") {
      return item.data.session.business.category === selectedCategory;
    }

    if (item.type === "CLINIC") {
      return selectedCategory === "CLINIC";
    }

    if (item.type === "REPAIR") {
      return selectedCategory === "REPAIR";
    }

    return false;
  });

  // Filter bookings based on selected category
  const filteredBookings =
    selectedCategory === "ALL"
      ? allBookings
      : allBookings.filter(
        (booking) => booking.session.business.category === selectedCategory,
      );

  // Filter repair jobs based on selected category
  const filteredRepairJobs =
    selectedCategory === "ALL" || selectedCategory === "REPAIR"
      ? repairJobs
      : [];

  // Filter clinic appointments based on selected category
  const filteredClinicAppointments =
    selectedCategory === "ALL" || selectedCategory === "CLINIC"
      ? clinicAppointments
      : [];

  function getRepairProgress(status: RepairJob["status"]) {
    if (status === "CANCELLED") return -1;

    return repairStatusSteps.findIndex((step) => step.status === status);
  }

  const totalFilteredBookings =
    filteredBookings.length +
    filteredRepairJobs.length +
    filteredClinicAppointments.length;

  const handleCancelBooking = async () => {
    if (!selectedBooking || cancelling) return;

    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?",
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setCancelError("");

      const response = await fetch(
        `/api/customer/queue/${selectedBooking.id}`,
        {
          method: "PATCH",
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to cancel booking.");
      }

      const cancelledBooking = {
        ...selectedBooking,
        status: "CANCELLED" as const,
      };

      setActiveTokens((previous) =>
        previous.filter((token) => token.id !== selectedBooking.id),
      );

      setPastTokens((previous) => [cancelledBooking, ...previous]);

      setSelectedBooking(cancelledBooking);
    } catch (error) {
      setCancelError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setCancelling(false);
    }
  };


  const handleCancelClinicAppointment = async (appointmentId: string) => {
    if (
      !selectedClinicAppointment ||
      selectedClinicAppointment.id !== appointmentId ||
      cancellingAppointmentId
    ) {
      return;
    }
    if (!window.confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    const appointmentToCancel = selectedClinicAppointment;

    try {
      setCancellingAppointmentId(appointmentId);
      setClinicCancelError("");

      const response = await fetch(
        `/api/customer/appointments/${appointmentId}`,
        { method: "PATCH" },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to cancel appointment.");
      }

      const cancelledAppointment = {
        ...appointmentToCancel,
        ...result.data,
      };

      setClinicAppointments((appointments) =>
        appointments.map((appointment) =>
          appointment.id === appointmentId ? cancelledAppointment : appointment,
        ),
      );
      setSelectedClinicAppointment(cancelledAppointment);
    } catch (error) {
      setClinicCancelError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setCancellingAppointmentId(null);
    }
  };

  const handleDeleteRecord = async (
    type: "SALON" | "CLINIC" | "REPAIR",
    id: string,
  ) => {
    if (deletingRecordId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this completed service?",
    );

    if (!confirmed) return;

    const endpoints = {
      SALON: `/api/customer/queue?tokenId=${id}`,
      CLINIC: `/api/customer/appointments?appointmentId=${id}`,
      REPAIR: `/api/customer/repairs?repairJobId=${id}`,
    };

    try {
      setDeletingRecordId(id);

      const response = await fetch(endpoints[type], {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete record.");
      }

      if (type === "SALON") {
        setActiveTokens((previous) =>
          previous.filter((item) => item.id !== id),
        );
        setPastTokens((previous) =>
          previous.filter((item) => item.id !== id),
        );
      }

      if (type === "CLINIC") {
        setClinicAppointments((previous) =>
          previous.filter((item) => item.id !== id),
        );
      }

      if (type === "REPAIR") {
        setRepairJobs((previous) =>
          previous.filter((item) => item.id !== id),
        );
      }
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setDeletingRecordId(null);
    }
  };

  return (
    <>
      <motion.section
        initial="hidden"
        animate="show"
        variants={staggerContainer}
        className="relative isolate min-h-screen mt-25 "
      >
        <motion.div
          variants={staggerContainer}
          className="mx-auto max-w-7xl space-y-10"
        >
          <motion.header
            variants={springItem as Variants}
            className="relative overflow-hidden rounded-4xl border border-[#B11226]/10 bg-white/85 p-6 shadow-[0_20px_55px_rgba(84,46,16,0.08)] sm:p-9"
          >
            <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border-30 border-white/35" />
            <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#B11226] shadow-sm">
                  <CalendarCheck size={14} />
                  Your Suvidha
                </p>
                <h1 className="mt-4 text-3xl font-black tracking-tight text-[#3d2824] sm:text-4xl">
                  Welcome back,{" "}
                  <span className="text-[#B11226]">
                    {session?.user?.name || "there"}
                  </span>
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-black/55 sm:text-base">
                  Your appointments, queue updates, and service details - all in
                  one place.
                </p>
              </div>

              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#B11226]/15 bg-white/75 px-4 py-3 text-sm font-bold text-[#8f0e1e] shadow-sm hover:border-[#B11226]/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 active:scale-95 hover:scale-103 duration-200 transition-all"
              >
                <LogOut size={17} />
                Log Out
              </button>
            </div>
          </motion.header>

          <motion.div variants={staggerContainer}>
            <motion.div variants={springItem as Variants} className="mb-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-[#B11226]">
                Stay in the loop
              </p>
              <h2 className="mt-1 text-2xl font-black tracking-tight text-[#3d2824]">
                Your bookings
              </h2>
              <p className="mt-1 text-sm text-black/50">
                Choose a category to find the booking you&apos;re looking for.
              </p>
            </motion.div>

            <motion.div
              variants={staggerContainer}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              {categories.map((category) => {
                const Icon = category.icon;
                const isSelected = selectedCategory === category.id;
                const count =
                  category.id === "ALL"
                    ? allBookings.length +
                    repairJobs.length +
                    clinicAppointments.length
                    : category.id === "REPAIR"
                      ? repairJobs.length
                      : category.id === "CLINIC"
                        ? clinicAppointments.length
                        : allBookings.filter(
                          (booking) =>
                            booking.session.business.category === category.id,
                        ).length;

                return (
                  <motion.button
                    key={category.id}
                    variants={springItem as Variants}
                    onClick={() => setSelectedCategory(category.id)}
                    aria-pressed={isSelected}
                    className={`group rounded-2xl border p-5 text-left shadow-[0_8px_24px_rgba(84,46,16,0.05)] transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 ${isSelected
                      ? "border-[#B11226] bg-[#B11226] text-white shadow-[0_14px_30px_rgba(177,18,38,0.18)]"
                      : "border-black/[0.07] bg-white/85 text-gray-900 hover:border-[#B11226]/30 hover:bg-white"
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${isSelected
                          ? "bg-white/15 text-white"
                          : "bg-[#F5EBD0]/70 text-[#B11226]"
                          }`}
                      >
                        <Icon size={20} />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${isSelected
                          ? "bg-white/15 text-white"
                          : "bg-[#F5EBD0]/70 text-[#8f0e1e]"
                          }`}
                      >
                        {count}
                      </span>
                    </div>
                    <h3 className="mt-4 font-bold">{category.label}</h3>
                    <p
                      className={`mt-1 text-xs ${isSelected ? "text-white/75" : "text-gray-500"
                        }`}
                    >
                      {count === 1 ? "1 booking" : `${count} bookings`}
                    </p>
                  </motion.button>
                );
              })}
            </motion.div>

            <motion.div variants={staggerContainer} className="mt-10">
              <motion.div
                variants={springItem as Variants}
                className="flex flex-wrap items-end justify-between gap-3"
              >
                <div>
                  <h2 className="text-xl font-black text-[#3d2824]">
                    {
                      categories.find(
                        (category) => category.id === selectedCategory,
                      )?.label
                    }
                  </h2>
                  <p className="mt-1 text-sm text-black/45">
                    {totalFilteredBookings === 1
                      ? "1 booking"
                      : `${totalFilteredBookings} bookings`}
                  </p>
                </div>
              </motion.div>

              {clinicError && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {clinicError}
                </div>
              )}

              {bookingsLoading ||
                (repairLoading &&
                  filteredBookings.length === 0 &&
                  (selectedCategory === "ALL" ||
                    selectedCategory === "REPAIR")) ||
                (clinicLoading &&
                  filteredClinicAppointments.length === 0 &&
                  (selectedCategory === "ALL" ||
                    selectedCategory === "CLINIC")) ? (
                <div
                  className="mt-5 grid gap-4 md:grid-cols-2"
                  aria-label="Loading bookings"
                  role="status"
                >
                  {[0, 1].map((item) => (
                    <div
                      key={item}
                      className="h-52 animate-pulse rounded-2xl border border-black/6 bg-white/70"
                    />
                  ))}
                  <span className="sr-only">Loading your bookings...</span>
                </div>
              ) : bookingError ? (
                <div
                  role="alert"
                  className="mt-5 rounded-2xl border border-red-200 bg-red-50/80 p-5 text-sm font-medium text-red-700"
                >
                  {bookingError}
                </div>
              ) : totalFilteredBookings === 0 &&
                repairError &&
                (selectedCategory === "ALL" ||
                  selectedCategory === "REPAIR") ? (
                <div
                  role="alert"
                  className="mt-5 rounded-2xl border border-red-200 bg-red-50/80 p-5 text-sm font-medium text-red-700"
                >
                  {repairError}
                </div>
              ) : totalFilteredBookings === 0 ? (
                <motion.div
                  variants={springItem as Variants}
                  className="mt-5 rounded-3xl border-2 border-dashed border-[#B11226]/20 bg-white/85 px-6 py-12 text-center shadow-sm"
                >
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                    <CalendarCheck size={26} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-[#3d2824]">
                    No bookings found
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-gray-500">
                    You don&apos;t have any bookings in this category yet.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key={selectedCategory}
                  initial="hidden"
                  animate="show"
                  variants={staggerContainer}
                  className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2"
                >
                  {repairError &&
                    (selectedCategory === "ALL" ||
                      selectedCategory === "REPAIR") && (
                      <div
                        role="alert"
                        className="rounded-2xl border border-red-200 bg-red-50/80 p-5 text-sm font-medium text-red-700 lg:col-span-2"
                      >
                        {repairError}
                      </div>
                    )}
                  {filteredSortedBookings.map((item) => {
                    if (item.type === "BOOKING") {
                      const booking = item.data;

                      return (
                        <motion.div
                          key={booking.id}
                          variants={springItem as Variants}
                          onClick={() => {
                            if (booking.session.business.category === "SALON") {
                              setSelectedBooking(booking);
                            }
                          }}
                          onKeyDown={(event) => {
                            if (
                              booking.session.business.category === "SALON" &&
                              (event.key === "Enter" || event.key === " ")
                            ) {
                              event.preventDefault();
                              setSelectedBooking(booking);
                            }
                          }}
                          role={
                            booking.session.business.category === "SALON"
                              ? "button"
                              : undefined
                          }
                          tabIndex={
                            booking.session.business.category === "SALON"
                              ? 0
                              : -1
                          }
                          aria-label={
                            booking.session.business.category === "SALON"
                              ? `View queue details for ${booking.session.business.name}`
                              : undefined
                          }
                          className={`group relative overflow-hidden rounded-2xl border border-black/[0.07] bg-white/95 p-5 shadow-[0_10px_30px_rgba(84,46,16,0.05)] transition duration-200 hover:border-[#B11226]/20 hover:shadow-[0_16px_38px_rgba(84,46,16,0.1)] ${booking.session.business.category === "SALON"
                            ? "cursor-pointer hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                            : ""
                            }`}
                        >
                          <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#B11226] via-[#D49A3A] to-[#B11226]/20" />

                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226] shadow-inner shadow-black/10">
                                {booking.session.business.category ===
                                  "SALON" ? (
                                  <Scissors size={21} />
                                ) : (
                                  <Stethoscope size={21} />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-black/40">
                                  {booking.session.business.category} booking
                                </p>
                                <h3 className="mt-1 truncate text-base font-black text-[#3d2824]">
                                  {booking.session.business.name}
                                </h3>
                                <p className="mt-0.5 truncate text-sm text-gray-500">
                                  {booking.service.name}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${statusStyles[booking.status]}`}
                              >
                                {booking.status.replace("_", " ")}
                              </span>

                              {(booking.status === "COMPLETED" ||
                                booking.status === "CANCELLED") && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      handleDeleteRecord("SALON", booking.id);
                                    }}
                                    disabled={deletingRecordId === booking.id}
                                    aria-label="Delete completed salon service"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                            </div>
                          </div>
                          <div className="mt-5 flex items-center justify-between rounded-xl border border-[#B11226]/5 bg-[#F5EBD0]/45 px-4 py-3.5">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-black/40">
                                Your queue token
                              </p>
                              <p className="mt-0.5 text-xs font-semibold text-black/55">
                                Keep this number for your visit
                              </p>
                            </div>
                            <span className="rounded-lg bg-white/80 px-3 py-1.5 text-lg font-black tabular-nums text-[#B11226] shadow-sm">
                              #{booking.tokenNumber}
                            </span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F5EBD0]/25 p-3.5 text-xs text-gray-600">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                                Duration
                              </p>
                              <p className="mt-1 flex min-w-0 items-center gap-2 text-sm font-semibold text-gray-800">
                                <Clock3
                                  size={14}
                                  className="shrink-0 text-[#B11226]"
                                />
                                <span className="truncate">
                                  {booking.service.duration} min
                                </span>
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                                Appointment
                              </p>
                              <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-gray-800">
                                <CalendarDays
                                  size={14}
                                  className="shrink-0 text-[#B11226]"
                                />
                                {new Date(
                                  booking.session.date,
                                ).toLocaleDateString("en-IN")}
                              </p>
                            </div>
                            <p className="col-span-2 flex min-w-0 items-center gap-2 border-t border-black/5 pt-3">
                              <MapPin
                                size={15}
                                className="shrink-0 text-[#B11226]"
                              />
                              <span className="truncate">
                                {booking.session.business.locations[0]?.area
                                  ? `${booking.session.business.locations[0].area}, `
                                  : ""}
                                {booking.session.business.locations[0]?.city ||
                                  booking.session.business.locations[0]
                                    ?.addressLine}
                              </span>
                            </p>
                          </div>

                          {booking.session.business.category === "SALON" && (
                            <div className="mt-4 flex items-center justify-between border-t border-black/6 pt-3 text-xs font-semibold text-black/50">
                              <span>Check your place in the live queue</span>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5EBD0]/65 px-3 py-1.5 font-bold text-[#B11226] transition-colors group-hover:bg-[#F5EBD0]">
                                View queue
                                <ArrowRight
                                  size={14}
                                  className="transition-transform group-hover:translate-x-1"
                                />
                              </span>
                            </div>
                          )}
                        </motion.div>
                      );
                    }

                    if (item.type === "CLINIC") {
                      const appointment = item.data;

                      return (
                        <motion.div
                          key={appointment.id}
                          variants={springItem as Variants}
                          className="group relative overflow-hidden rounded-2xl border border-black/[0.07] bg-white/95 p-5 shadow-[0_10px_30px_rgba(84,46,16,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B11226]/20 hover:shadow-[0_16px_38px_rgba(84,46,16,0.1)]"
                        >
                          <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#B11226] via-[#D49A3A] to-[#B11226]/20" />

                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226] shadow-inner shadow-black/10">
                                <Stethoscope size={21} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-black/40">
                                  Clinic appointment
                                </p>
                                <h3 className="mt-1 truncate text-base font-black text-[#3d2824]">
                                  {appointment.business.name}
                                </h3>
                                <p className="mt-0.5 truncate text-sm text-gray-500">
                                  {appointment.service.name}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${clinicAppointmentStatusStyles[appointment.status]}`}
                              >
                                {appointment.status.replace("_", " ")}
                              </span>

                              {(appointment.status === "COMPLETED" ||
                                appointment.status === "CANCELLED") && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      handleDeleteRecord("CLINIC", appointment.id);
                                    }}
                                    disabled={deletingRecordId === appointment.id}
                                    aria-label="Delete completed clinic appointment"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                            </div>
                          </div>

                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B11226]/5 bg-[#F5EBD0]/45 px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 text-[#B11226] shadow-sm">
                                <CalendarDays size={17} />
                              </span>
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-black/40">
                                  Appointment
                                </p>
                                <p className="mt-0.5 text-sm font-bold text-[#3d2824]">
                                  {new Date(
                                    appointment.appointmentDate,
                                  ).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </p>
                              </div>
                            </div>
                            <p className="inline-flex items-center gap-2 rounded-lg bg-white/80 px-3 py-2 text-sm font-bold text-[#3d2824] shadow-sm">
                              <Clock3 size={15} className="text-[#B11226]" />
                              {appointment.startTime} - {appointment.endTime}
                            </p>
                          </div>

                          <div className="mt-4 flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5EBD0]/70 text-[#B11226]">
                              <Users size={16} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                                Doctor
                              </p>
                              <p className="mt-0.5 truncate text-sm font-semibold text-gray-800">
                                {appointment.doctor.name}
                                <span className="font-normal text-gray-500">
                                  {" "}
                                  · {appointment.doctor.specialization}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-3 border-t border-black/6 pt-3">
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-black/50">
                              <span>{appointment.service.duration} min</span>
                              <span>₹{appointment.service.price}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setClinicCancelError("");
                                setSelectedClinicAppointment(appointment);
                              }}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F5EBD0]/65 px-3 py-2 text-xs font-bold text-[#B11226] transition-colors hover:bg-[#F5EBD0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                            >
                              View details
                              <ArrowRight
                                size={14}
                                className="transition-transform group-hover:translate-x-1"
                              />
                            </button>
                          </div>
                        </motion.div>
                      );
                    }

                    const job = item.data;
                    const currentProgress = getRepairProgress(job.status);

                    return (
                      <motion.div
                        key={job.id}
                        variants={springItem as Variants}
                        className="group relative overflow-hidden rounded-2xl border border-black/[0.07] bg-white/95 p-5 shadow-[0_10px_30px_rgba(84,46,16,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B11226]/20 hover:shadow-[0_16px_38px_rgba(84,46,16,0.1)]"
                      >
                        <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#B11226] via-[#D49A3A] to-[#B11226]/20" />

                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226] shadow-inner shadow-black/10">
                              <Wrench size={21} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-black/40">
                                Repair booking
                              </p>
                              <h3 className="mt-1 truncate text-base font-black text-[#3d2824]">
                                {job.business.name}
                              </h3>
                              <p className="mt-0.5 truncate text-sm text-gray-500">
                                {job.service?.name || "Repair Service"}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${repairCardStatusStyles[job.status]
                                }`}
                            >
                              {job.status.replaceAll("_", " ")}
                            </span>
                            {(job.status === "COLLECTED" ||
                              job.status === "CANCELLED") && (
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleDeleteRecord("REPAIR", job.id);
                                  }}
                                  disabled={deletingRecordId === job.id}
                                  aria-label="Delete collected repair"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between rounded-xl border border-[#B11226]/5 bg-[#F5EBD0]/45 px-4 py-3.5">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-black/40">
                              Repair job
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-black/55">
                              Keep this number for reference
                            </p>
                          </div>
                          <span className="rounded-lg bg-white/80 px-3 py-1.5 text-lg font-black tabular-nums text-[#B11226] shadow-sm">
                            #{job.jobNumber}
                          </span>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F5EBD0]/25 p-3.5 text-xs text-gray-600">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                              Item
                            </p>
                            <p className="mt-1 flex min-w-0 items-center gap-2 text-sm font-semibold text-gray-800">
                              <Wrench
                                size={14}
                                className="shrink-0 text-[#B11226]"
                              />
                              <span className="truncate">
                                {job.itemName ||
                                  job.service?.name ||
                                  "Repair item"}
                              </span>
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                              Booked
                            </p>
                            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-gray-800">
                              <CalendarDays
                                size={14}
                                className="shrink-0 text-[#B11226]"
                              />
                              {new Date(job.createdAt).toLocaleDateString(
                                "en-IN",
                              )}
                            </p>
                          </div>
                          <p className="col-span-2 flex min-w-0 items-center gap-2 border-t border-black/5 pt-3">
                            <MapPin
                              size={15}
                              className="shrink-0 text-[#B11226]"
                            />
                            <span className="truncate">
                              {job.business.locations[0]?.area
                                ? `${job.business.locations[0].area}, `
                                : ""}
                              {job.business.locations[0]?.city ||
                                job.business.locations[0]?.addressLine}
                            </span>
                          </p>
                        </div>

                        {job.issue && (
                          <div className="mt-3 rounded-xl border border-black/5 bg-white px-3.5 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
                              Reported issue
                            </p>
                            <p className="mt-1 line-clamp-2 text-sm leading-5 text-gray-700">
                              {job.issue}
                            </p>
                          </div>
                        )}

                        {job.status === "CANCELLED" ? (
                          <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-semibold text-rose-800">
                            <X size={16} className="shrink-0" />
                            This repair job has been cancelled.
                          </div>
                        ) : (
                          <div className="mt-5 rounded-2xl border border-[#B11226]/10 bg-linear-to-br from-[#fffdf8] to-[#F5EBD0]/45 p-4">
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-xs font-extrabold uppercase tracking-wider text-[#3d2824]">
                                Repair progress
                              </p>
                              <span className="rounded-full border border-[#B11226]/10 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#B11226] shadow-sm">
                                Step {currentProgress + 1} of{" "}
                                {repairStatusSteps.length}
                              </span>
                            </div>

                            <div
                              className="relative mt-5"
                              role="progressbar"
                              aria-label="Repair progress"
                              aria-valuemin={1}
                              aria-valuemax={repairStatusSteps.length}
                              aria-valuenow={currentProgress + 1}
                            >
                              <div className="absolute left-[10%] right-[10%] top-3 h-1 rounded-full bg-black/10">
                                <div
                                  className="h-full rounded-full bg-linear-to-r from-[#B11226] to-[#D49A3A] transition-[width]"
                                  style={{
                                    width: `${(currentProgress / (repairStatusSteps.length - 1)) * 100}%`,
                                  }}
                                />
                              </div>
                              <ol className="relative grid grid-cols-5 gap-1">
                                {repairStatusSteps.map((step, index) => {
                                  const isCompleted = index < currentProgress;
                                  const isCurrent = index === currentProgress;

                                  return (
                                    <li
                                      key={step.status}
                                      className="flex min-w-0 flex-col items-center gap-2 text-center"
                                    >
                                      <div
                                        className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-extrabold shadow-sm ${isCompleted
                                          ? "border-[#B11226] bg-[#B11226] text-white"
                                          : isCurrent
                                            ? "border-[#B11226] bg-white text-[#B11226] ring-4 ring-[#B11226]/10"
                                            : "border-gray-300 bg-white text-gray-400"
                                          }`}
                                      >
                                        {isCompleted ? "✓" : index + 1}
                                      </div>

                                      <span
                                        aria-current={
                                          isCurrent ? "step" : undefined
                                        }
                                        className={`text-[9px] leading-3 sm:text-[10px] sm:leading-4 ${isCurrent
                                          ? "font-extrabold text-[#B11226]"
                                          : isCompleted
                                            ? "font-semibold text-gray-600"
                                            : "text-gray-400"
                                          }`}
                                      >
                                        {step.label}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ol>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.section>

      {/* Booking Details Modal */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selectedBooking && (
              <motion.div
                key="booking-details-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelectedBooking(null)}
                className="fixed inset-0 z-9999 flex items-center justify-center bg-[#211614]/55 p-3 backdrop-blur-md sm:p-6"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ type: "spring", stiffness: 320, damping: 26 }}
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="booking-dialog-title"
                  className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[1.75rem] border border-white/60 bg-linear-to-br from-[#fffdf8] to-[#F5EBD0] p-5 shadow-[0_30px_90px_rgba(27,16,13,0.3)] sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-[0.17em] text-[#B11226]">
                        Your appointment
                      </p>

                      <h2
                        id="booking-dialog-title"
                        className="mt-2 text-2xl font-black tracking-tight text-[#3d2824] sm:text-3xl"
                      >
                        {selectedBooking.session.business.name}
                      </h2>

                      <p className="mt-1 text-sm font-medium text-gray-600">
                        {selectedBooking.service.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBooking(null)}
                      className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/6 bg-white/80 text-gray-600 shadow-sm transition hover:border-[#B11226]/20 hover:bg-[#B11226] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                      aria-label="Close modal"
                    >
                      <X
                        size={18}
                        className="transition-transform duration-300 group-hover:rotate-90"
                      />
                    </button>
                  </div>

                  <div className="mt-6 rounded-2xl border border-black/5 bg-white/85 p-5 shadow-[0_10px_30px_rgba(84,46,16,0.05)] sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#B11226] text-lg font-black tabular-nums text-white shadow-[0_8px_18px_rgba(177,18,38,0.2)]">
                          #{selectedBooking.tokenNumber}
                        </span>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-black/40">
                            Queue token
                          </p>
                          <p className="mt-0.5 font-bold text-[#3d2824]">
                            {selectedBooking.service.name}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-[11px] font-extrabold ${statusStyles[selectedBooking.status]
                          }`}
                      >
                        {selectedBooking.status.replace("_", " ")}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <Clock3 size={14} className="text-[#B11226]" />
                          Duration
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {selectedBooking.service.duration} minutes
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <CalendarDays size={14} className="text-[#B11226]" />
                          Booking date
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {new Date(
                            selectedBooking.session.date,
                          ).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <MapPin size={14} className="text-[#B11226]" />
                          Location
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {[
                            selectedBooking.session.business.locations[0]?.area,
                            selectedBooking.session.business.locations[0]?.city,
                          ]
                            .filter(Boolean)
                            .join(", ") ||
                            selectedBooking.session.business.locations[0]
                              ?.addressLine ||
                            "Location not provided"}
                        </p>
                      </div>
                    </div>

                    {selectedBooking.status === "WAITING" && (
                      <div className="mt-5 rounded-2xl border border-[#d9c596]/65 bg-linear-to-br from-[#fffaf0] to-[#F5EBD0]/60 p-4 sm:p-5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#B11226] shadow-sm">
                            <Timer size={19} />
                          </span>
                          <div>
                            <h3 className="font-black text-[#3d2824]">
                              Your place in line
                            </h3>
                            <p className="mt-0.5 text-xs text-black/50">
                              Queue position{" "}
                              <span className="font-bold text-[#8f0e1e]">
                                #{selectedBooking.queuePosition}
                              </span>
                            </p>
                          </div>
                        </div>

                        {cancelError && (
                          <p
                            role="alert"
                            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                          >
                            {cancelError}
                          </p>
                        )}

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <div className="rounded-xl border border-white/80 bg-white/75 p-3.5">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                              <Users size={14} className="text-[#B11226]" />
                              People ahead
                            </p>
                            <p className="mt-2 text-2xl font-black tabular-nums text-[#3d2824]">
                              {selectedBooking.peopleAhead ?? 0}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/80 bg-white/75 p-3.5">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                              <Clock3 size={14} className="text-[#B11226]" />
                              Est. wait
                            </p>
                            <p className="mt-2 text-2xl font-black tabular-nums text-[#B11226]">
                              {selectedBooking.estimatedWaitMinutes ?? 0}
                              <span className="ml-1 text-sm font-bold">min</span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleCancelBooking}
                          disabled={cancelling}
                          className="mt-4 w-full rounded-xl border border-rose-200 bg-white/75 px-4 py-3 text-sm font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {cancelling ? "Cancelling booking..." : "Cancel booking"}
                        </button>
                      </div>
                    )}

                    {selectedBooking.status === "IN_PROGRESS" && (
                      <div
                        role="status"
                        className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-5"
                      >
                        <p className="font-bold text-sky-900">
                          Your service is in progress
                        </p>
                        <p className="mt-1 text-sm leading-6 text-sky-800">
                          The business is currently serving you.
                        </p>
                      </div>
                    )}

                    {selectedBooking.status === "COMPLETED" && (
                      <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                        <h3 className="font-bold text-emerald-900">
                          Service Completed Successfully!
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-emerald-800">
                          Your booking has been completed. Thank you for choosing
                          this business.
                        </p>
                      </div>
                    )}

                    {selectedBooking.status === "CANCELLED" && (
                      <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-5">
                        <h3 className="font-bold text-rose-900">
                          Booking cancelled
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-rose-800">
                          This booking has been cancelled.
                        </p>
                      </div>
                    )}

                    {selectedBooking.status === "SKIPPED" && (
                      <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-100 p-5">
                        <h3 className="font-bold text-stone-800">Token skipped</h3>
                        <p className="mt-1 text-sm leading-6 text-stone-600">
                          Your token was skipped by the business.
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Clinic Appointment Details Modal */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selectedClinicAppointment && (
              <motion.div
                key="clinic-appointment-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelectedClinicAppointment(null)}
                className="fixed inset-0 z-9999 flex items-center justify-center bg-[#211614]/55 p-3 backdrop-blur-md sm:p-6"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ type: "spring", stiffness: 320, damping: 26 }}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="clinic-dialog-title"
                  onClick={(event) => event.stopPropagation()}
                  className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[1.75rem] border border-white/60 bg-linear-to-br from-[#fffdf8] to-[#F5EBD0] p-5 shadow-[0_30px_90px_rgba(27,16,13,0.3)] sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-[0.17em] text-[#B11226]">
                        Clinic appointment
                      </p>
                      <h2
                        id="clinic-dialog-title"
                        className="mt-2 text-2xl font-black tracking-tight text-[#3d2824] sm:text-3xl"
                      >
                        {selectedClinicAppointment.business.name}
                      </h2>
                      <p className="mt-1 text-sm font-medium text-gray-600">
                        {selectedClinicAppointment.service.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setClinicCancelError("");
                        setSelectedClinicAppointment(null);
                      }}
                      className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/6 bg-white/80 text-gray-600 shadow-sm transition hover:border-[#B11226]/20 hover:bg-[#B11226] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                      aria-label="Close appointment details"
                    >
                      <X
                        size={18}
                        className="transition-transform duration-300 group-hover:rotate-90"
                      />
                    </button>
                  </div>

                  <div className="mt-6 rounded-2xl border border-black/5 bg-white/85 p-5 shadow-[0_10px_30px_rgba(84,46,16,0.05)] sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#B11226] text-white shadow-[0_8px_18px_rgba(177,18,38,0.2)]">
                          <Stethoscope size={22} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-black/40">
                            Appointment for
                          </p>
                          <p className="mt-0.5 truncate font-bold text-[#3d2824]">
                            {selectedClinicAppointment.doctor.name}
                          </p>
                          <p className="truncate text-sm text-gray-500">
                            {selectedClinicAppointment.doctor.specialization}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex w-fit shrink-0 items-center rounded-full border px-3 py-1.5 text-[11px] font-extrabold ${clinicAppointmentStatusStyles[
                          selectedClinicAppointment.status
                        ]
                          }`}
                      >
                        {selectedClinicAppointment.status.replace("_", " ")}
                      </span>
                    </div>

                    {["BOOKED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(
                      selectedClinicAppointment.status,
                    ) && (
                        <div className="mt-5 rounded-2xl border border-[#B11226]/15 bg-[#B11226]/4 p-4 sm:p-5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-extrabold text-[#3d2824]">
                              Your Clinic Queue
                            </p>
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#B11226]">
                              Queue #{selectedClinicAppointment.queuePosition ?? "—"}
                            </span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-3">
                            <div className="rounded-xl bg-white p-3">
                              <p className="text-xs font-semibold text-black/45">
                                People ahead
                              </p>
                              <p className="mt-1 text-2xl font-black text-[#3d2824]">
                                {selectedClinicAppointment.peopleAhead ?? "—"}
                              </p>
                            </div>

                            <div className="rounded-xl bg-white p-3">
                              <p className="text-xs font-semibold text-black/45">
                                Estimated waiting
                              </p>
                              <p className="mt-1 text-2xl font-black text-[#3d2824]">
                                {selectedClinicAppointment.estimatedWaitingMinutes ??
                                  "—"}
                                <span className="ml-1 text-xs font-bold">min</span>
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs leading-5 text-black/50">
                            Waiting time is an estimate based on appointments
                            scheduled before yours.
                          </p>
                        </div>
                      )}

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <CalendarDays size={14} className="text-[#B11226]" />
                          Appointment date
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {new Date(
                            selectedClinicAppointment.appointmentDate,
                          ).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <Clock3 size={14} className="text-[#B11226]" />
                          Appointment time
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {selectedClinicAppointment.startTime} -{" "}
                          {selectedClinicAppointment.endTime}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <Timer size={14} className="text-[#B11226]" />
                          Duration
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          {selectedClinicAppointment.service.duration} minutes
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <span className="font-black text-[#B11226]">₹</span>
                          Service price
                        </p>
                        <p className="mt-1.5 font-bold text-[#3d2824]">
                          ₹{selectedClinicAppointment.service.price}
                        </p>
                      </div>

                      <div className="col-span-2 rounded-xl bg-[#F5EBD0]/45 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-black/45">
                          <MapPin size={14} className="text-[#B11226]" />
                          Clinic location
                        </p>
                        <p className="mt-1.5 font-bold leading-6 text-[#3d2824]">
                          {selectedClinicAppointment.business.locations[0]
                            ? [
                              selectedClinicAppointment.business.locations[0]
                                .addressLine,
                              selectedClinicAppointment.business.locations[0]
                                .area,
                              selectedClinicAppointment.business.locations[0]
                                .city,
                            ]
                              .filter(Boolean)
                              .join(", ")
                            : "Address not available"}
                        </p>
                      </div>
                    </div>

                    {clinicCancelError && (
                      <p
                        role="alert"
                        className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                      >
                        {clinicCancelError}
                      </p>
                    )}

                    {["BOOKED", "CONFIRMED"].includes(
                      selectedClinicAppointment.status,
                    ) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCancelClinicAppointment(
                              selectedClinicAppointment.id,
                            )
                          }
                          disabled={
                            cancellingAppointmentId === selectedClinicAppointment.id
                          }
                          className="mt-5 w-full rounded-xl border border-rose-200 bg-white/75 px-4 py-3 text-sm font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {cancellingAppointmentId === selectedClinicAppointment.id
                            ? "Cancelling appointment..."
                            : "Cancel appointment"}
                        </button>
                      )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
