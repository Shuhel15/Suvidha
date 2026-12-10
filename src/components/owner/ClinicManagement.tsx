"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  RefreshCw,
  CalendarDays,
  Clock3,
  UserRound,
  Phone,
  Mail,
  Stethoscope,
  Play,
  CheckCircle,
  Users,
  BadgeCheck,
  Plus,
  SquarePen,
  Save,
  Trash,
} from "lucide-react";
import { motion, type Variants } from "framer-motion";
import { staggerContainer, springItem } from "../layout/animation";


type AppointmentStatus =
  | "BOOKED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "EXPIRED";

type Appointment = {
  id: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
  doctor: {
    id: string;
    name: string;
    specialization: string;
  };
  service: {
    id: string;
    name: string;
  };
  business: {
    id: string;
    name: string;
  };
};

type Doctor = {
  id: string;
  name: string;
  specialization: string;
  qualification: string | null;
  experience: number | null;
  consultationFee: number;
  isActive: boolean;
};

type DoctorLeave = {
  id: string;
  date: string;
  reason: string | null;
  doctor: {
    id: string;
    name: string;
    specialization: string;
  };
};

type ClinicManagementProps = {
  businessId: string;
  businessName: string;
};

const statusStyles: Record<AppointmentStatus, string> = {
  BOOKED: "bg-blue-100 text-blue-700",
  CONFIRMED: "bg-indigo-100 text-indigo-700",
  CHECKED_IN: "bg-amber-100 text-amber-800",
  IN_PROGRESS: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-rose-100 text-rose-700",
  NO_SHOW: "bg-gray-100 text-gray-600",
  EXPIRED: "bg-gray-100 text-gray-500",
};

const tabs = [
  "Appointments",
  "Doctors",
  "Availability",
  "Doctor Leaves",
] as const;

type Tab = (typeof tabs)[number];

export default function ClinicManagement({
  businessId,
  businessName,
}: ClinicManagementProps) {
  const [activeTab, setActiveTab] = useState<Tab>("Appointments");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState<
    string | null
  >(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [showDoctorForm, setShowDoctorForm] = useState(false);
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [doctorForm, setDoctorForm] = useState({
    name: "",
    specialization: "",
    qualification: "",
    experience: "",
    consultationFee: "0",
  });
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [selectedAppointmentDoctorId, setSelectedAppointmentDoctorId] =
    useState("ALL");

  const [doctorSchedules, setDoctorSchedules] = useState<
    {
      dayOfWeek: number;
      startTime: string | null;
      endTime: string | null;
      isAvailable: boolean;
    }[]
  >([]);

  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);

  const [selectedLeaveDoctorId, setSelectedLeaveDoctorId] = useState("");
  const [leaveDate, setLeaveDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [doctorLeaves, setDoctorLeaves] = useState<DoctorLeave[]>([]);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [savingLeave, setSavingLeave] = useState(false);
  const [deletingLeaveId, setDeletingLeaveId] = useState<string | null>(null);

  // Fetch appointments function
  const fetchAppointments = useCallback(async () => {
    try {
      const response = await fetch("/api/owner/appointments", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch appointments.");
      }

      const clinicAppointments = (result.data as Appointment[]).filter(
        (appointment) => appointment.business.id === businessId,
      );

      setAppointments(clinicAppointments);
    } catch (error) {
      console.error("Clinic appointments error:", error);

      toast.error(
        error instanceof Error ? error.message : "Unable to load appointments.",
      );
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    let ignore = false;

    async function loadDoctors() {
      try {
        const response = await fetch(
          `/api/owner/doctors?businessId=${businessId}`,
          { cache: "no-store" },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to fetch doctors.");
        }

        if (!ignore) {
          setDoctors(result.data.doctors);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Clinic doctors error:", error);
        }
      }
    }

    async function loadAppointments() {
      try {
        const response = await fetch("/api/owner/appointments", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to fetch appointments.");
        }

        if (!ignore) {
          const clinicAppointments = (result.data as Appointment[]).filter(
            (appointment) => appointment.business.id === businessId,
          );

          setAppointments(clinicAppointments);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Clinic appointments error:", error);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadAppointments();
    loadDoctors();

    const intervalId = setInterval(loadAppointments, 5000);

    return () => {
      ignore = true;
      clearInterval(intervalId);
    };
  }, [businessId]);

  // Update appointment status function
  const updateAppointmentStatus = async (
    appointmentId: string,
    status: "IN_PROGRESS" | "COMPLETED",
  ) => {
    try {
      setUpdatingAppointmentId(appointmentId);

      const response = await fetch(`/api/owner/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Status update failed.");
      }

      toast.success(result.message || "Appointment updated.");
      await fetchAppointments();
    } catch (error) {
      console.error("Appointment update error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update appointment.",
      );
    } finally {
      setUpdatingAppointmentId(null);
    }
  };

  //Filter all appointments based on selected doctor
  const filteredAppointments = useMemo(
    () =>
      selectedAppointmentDoctorId === "ALL"
        ? appointments
        : appointments.filter(
            (appointment) =>
              appointment.doctor?.id === selectedAppointmentDoctorId,
          ),
    [appointments, selectedAppointmentDoctorId],
  );

  // Filter active appointments
  const filteredActiveAppointments = filteredAppointments.filter(
    (appointment) =>
      ["BOOKED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(
        appointment.status,
      ),
  );
  // Filter completed appointments
  const filteredCompletedAppointments = filteredAppointments.filter(
    (appointment) => appointment.status === "COMPLETED",
  );
  // Filter past appointments
  const filteredPastAppointments = filteredAppointments.filter((appointment) =>
    ["CANCELLED", "NO_SHOW", "EXPIRED"].includes(appointment.status),
  );

  //Fetch doctors function
  const fetchDoctors = useCallback(async () => {
    try {
      setDoctorsLoading(true);

      const response = await fetch(
        `/api/owner/doctors?businessId=${businessId}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch doctors.");
      }

      setDoctors(result.data.doctors);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to fetch doctors.",
      );
    } finally {
      setDoctorsLoading(false);
    }
  }, [businessId]);

  //Fetch doctor availability function
  const fetchDoctorAvailability = async (doctorId: string) => {
    try {
      setAvailabilityLoading(true);

      const response = await fetch(
        `/api/owner/doctors/availability?doctorId=${doctorId}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to fetch doctor availability.",
        );
      }

      setDoctorSchedules(
        Array.from({ length: 7 }, (_, index) => {
          const dayOfWeek = index + 1;

          const existing = result.data.schedules.find(
            (schedule: (typeof doctorSchedules)[number]) =>
              schedule.dayOfWeek === dayOfWeek,
          );

          return (
            existing || {
              dayOfWeek,
              startTime: null,
              endTime: null,
              isAvailable: false,
            }
          );
        }),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to fetch doctor availability.",
      );
    } finally {
      setAvailabilityLoading(false);
    }
  };

  //Save doctor availability function
  const handleSaveAvailability = async () => {
    if (!selectedDoctorId) {
      toast.error("Please select a doctor.");
      return;
    }

    for (const schedule of doctorSchedules) {
      if (schedule.isAvailable) {
        if (!schedule.startTime || !schedule.endTime) {
          toast.error("Please enter timings for all available days.");
          return;
        }

        if (schedule.startTime >= schedule.endTime) {
          toast.error("End time must be after start time.");
          return;
        }
      }
    }

    try {
      setSavingAvailability(true);

      const response = await fetch("/api/owner/doctors/availability", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctorId: selectedDoctorId,
          schedules: doctorSchedules,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save availability.");
      }

      toast.success("Doctor availability saved successfully.");
      await fetchDoctorAvailability(selectedDoctorId);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save availability.",
      );
    } finally {
      setSavingAvailability(false);
    }
  };

  //Create doctor function
  const handleCreateDoctor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setSavingDoctor(true);

      const doctorDetails = {
        name: doctorForm.name.trim(),
        specialization: doctorForm.specialization.trim(),
        consultationFee: Number(doctorForm.consultationFee),
      };

      const response = await fetch("/api/owner/doctors", {
        method: editingDoctorId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          editingDoctorId
            ? {
                doctorId: editingDoctorId,
                ...doctorDetails,
                qualification: doctorForm.qualification.trim() || null,
                experience:
                  doctorForm.experience.trim() === ""
                    ? null
                    : Number(doctorForm.experience),
              }
            : {
                businessId,
                ...doctorDetails,
                qualification: doctorForm.qualification.trim() || undefined,
                experience:
                  doctorForm.experience.trim() === ""
                    ? undefined
                    : Number(doctorForm.experience),
              },
        ),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to add doctor.");
      }

      toast.success(
        editingDoctorId
          ? "Doctor updated successfully!"
          : "Doctor added successfully!",
      );

      setDoctorForm({
        name: "",
        specialization: "",
        qualification: "",
        experience: "",
        consultationFee: "0",
      });

      setEditingDoctorId(null);
      setShowDoctorForm(false);
      await fetchDoctors();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to add doctor.",
      );
    } finally {
      setSavingDoctor(false);
    }
  };

  //Edit doctor function
  const handleUpdateDoctor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!editingDoctorId) return;

    try {
      setSavingDoctor(true);

      const payload = {
        doctorId: editingDoctorId,
        name: doctorForm.name.trim(),
        specialization: doctorForm.specialization.trim(),
        qualification: doctorForm.qualification.trim() || null,
        experience:
          doctorForm.experience.trim() === ""
            ? null
            : Number(doctorForm.experience),
        consultationFee: Number(doctorForm.consultationFee),
      };

      const response = await fetch("/api/owner/doctors", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update doctor.");
      }

      toast.success("Doctor updated successfully!");

      setEditingDoctorId(null);
      setShowDoctorForm(false);

      setDoctorForm({
        name: "",
        specialization: "",
        qualification: "",
        experience: "",
        consultationFee: "0",
      });

      await fetchDoctors();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update doctor.",
      );
    } finally {
      setSavingDoctor(false);
    }
  };

  //Fetch doctor leaves function
  const fetchDoctorLeaves = async () => {
    try {
      setLeavesLoading(true);

      const response = await fetch(
        `/api/owner/doctors/leave?businessId=${businessId}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch doctor leaves.");
      }

      setDoctorLeaves(result.data.leaves);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to fetch doctor leaves.",
      );
    } finally {
      setLeavesLoading(false);
    }
  };

  //Add doctor leave function
  const handleAddDoctorLeave = async () => {
    if (!selectedLeaveDoctorId) {
      toast.error("Please select a doctor.");
      return;
    }

    if (!leaveDate) {
      toast.error("Please select a leave date.");
      return;
    }

    try {
      setSavingLeave(true);

      const response = await fetch("/api/owner/doctors/leave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctorId: selectedLeaveDoctorId,
          date: leaveDate,
          reason: leaveReason.trim() || undefined,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to add doctor leave.");
      }

      toast.success("Doctor leave added successfully.");

      setLeaveDate("");
      setLeaveReason("");

      await fetchDoctorLeaves();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add doctor leave.",
      );
    } finally {
      setSavingLeave(false);
    }
  };

  //Delete doctor leave function
  const handleDeleteDoctorLeave = async (leaveId: string) => {
    try {
      setDeletingLeaveId(leaveId);

      const response = await fetch("/api/owner/doctors/leave", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ leaveId }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete doctor leave.");
      }

      toast.success("Doctor leave deleted successfully.");

      await fetchDoctorLeaves();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to delete doctor leave.",
      );
    } finally {
      setDeletingLeaveId(null);
    }
  };

  const summary = [
    {
      label: "Active",
      count: filteredActiveAppointments.length,
      icon: Clock3,
      iconClass: "bg-[#F5EBD0] text-[#B11226]",
    },
    {
      label: "In progress",
      count: filteredAppointments.filter(
        (appointment) => appointment.status === "IN_PROGRESS",
      ).length,
      icon: Stethoscope,
      iconClass: "bg-amber-100 text-amber-800",
    },
    {
      label: "Completed",
      count: filteredCompletedAppointments.length,
      icon: BadgeCheck,
      iconClass: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Total appointments",
      count: filteredAppointments.length,
      icon: Users,
      iconClass: "bg-rose-100 text-rose-700",
    },
  ];

  const renderAppointment = (appointment: Appointment) => (
    <motion.article
      key={appointment.id}
      variants={springItem as Variants}
      className="group relative overflow-hidden rounded-2xl border border-black/5 bg-white p-5 shadow-[0_12px_35px_rgba(80,45,20,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B11226]/20 hover:shadow-[0_18px_40px_rgba(80,45,20,0.1)]"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#B11226] via-[#D49A3A] to-[#B11226]/20" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
            <UserRound size={22} />
          </div>

          <div className="min-w-0">
            <h3 className="truncate font-bold text-gray-900">
              {appointment.customer.name}
            </h3>
            <p className="mt-1 text-xs text-black/45">
              {appointment.service.name}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
            statusStyles[appointment.status]
          }`}
        >
          {appointment.status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="mt-5 space-y-3 rounded-xl bg-[#F5EBD0]/45 p-3.5">
        <p className="flex items-center gap-2 text-sm text-gray-700">
          <Stethoscope size={15} className="shrink-0 text-[#B11226]" />
          {appointment.doctor.name}
          <span className="text-xs text-black/45">
            ({appointment.doctor.specialization})
          </span>
        </p>

        <p className="flex items-center gap-2 text-sm text-gray-700">
          <CalendarDays size={15} className="shrink-0 text-[#B11226]" />
          {new Date(appointment.appointmentDate).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          })}
        </p>

        <p className="flex items-center gap-2 text-sm text-gray-700">
          <Clock3 size={15} className="shrink-0 text-[#B11226]" />
          {appointment.startTime} – {appointment.endTime}
        </p>
      </div>

      {appointment.customer.phone && (
        <p className="mt-4 flex items-center gap-2 text-sm text-black/55">
          <Phone size={15} className="shrink-0 text-[#B11226]" />
          {appointment.customer.phone}
        </p>
      )}

      {appointment.customer.email && (
        <p className="mt-2 flex items-center gap-2 break-all text-sm text-black/55">
          <Mail size={15} className="shrink-0 text-[#B11226]" />
          {appointment.customer.email}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2 border-t border-black/5 pt-4">
        {appointment.status === "BOOKED" && appointment.status && (
          <button
            type="button"
            disabled={updatingAppointmentId === appointment.id}
            onClick={() =>
              updateAppointmentStatus(appointment.id, "IN_PROGRESS")
            }
            className="flex min-h-10 items-center gap-2 rounded-xl bg-[#B11226] px-3.5 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#8f0e1e] disabled:cursor-wait disabled:opacity-50"
          >
            <Play size={15} />
            Start appointment
          </button>
        )}

        {appointment.status === "IN_PROGRESS" && (
          <button
            type="button"
            disabled={updatingAppointmentId === appointment.id}
            onClick={() => updateAppointmentStatus(appointment.id, "COMPLETED")}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-50"
          >
            <CheckCircle size={15} />
            Complete
          </button>
        )}
      </div>
    </motion.article>
  );

  const renderSection = (
    title: string,
    description: string,
    sectionAppointments: Appointment[],
    emptyMessage: string,
  ) => (
    <motion.section
      variants={springItem as Variants}
      className="rounded-3xl border border-black/5 bg-white p-5 shadow-[0_12px_35px_rgba(80,45,20,0.05)] sm:p-6"
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-gray-900">{title}</h3>
          <p className="mt-0.5 text-xs text-black/45">{description}</p>
        </div>

        <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-[#B11226]/10 px-2 text-sm font-bold text-[#B11226]">
          {sectionAppointments.length}
        </span>
      </div>

      {sectionAppointments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#B11226]/20 bg-[#F5EBD0]/25 px-5 py-8 text-center">
          <p className="text-sm font-semibold text-gray-700">{emptyMessage}</p>
        </div>
      ) : (
        <motion.div
          variants={staggerContainer}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {sectionAppointments.map(renderAppointment)}
        </motion.div>
      )}
    </motion.section>
  );

  if (loading) {
    return (
      <div className="mt-25 flex min-h-64 flex-col items-center justify-center rounded-3xl border border-black/5 bg-white shadow-[0_12px_35px_rgba(80,45,20,0.06)]">
        <RefreshCw className="h-7 w-7 animate-spin text-[#B11226]" />
        <p className="mt-4 text-sm font-semibold text-black/55">
          Loading clinic appointments...
        </p>
      </div>
    );
  }

return (
  <motion.main
    className="mt-25 min-h-screen "
    initial="hidden"
    animate="show"
    variants={staggerContainer}
  >
    <motion.div
      className="mx-auto max-w-7xl"
      variants={staggerContainer}
    >
      <motion.header
        variants={springItem as Variants}
        className="rounded-3xl border border-black/5 bg-white/50 p-5 shadow-[0_20px_60px_rgba(80,45,20,0.07)] backdrop-blur-sm sm:p-8"
      >
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#B11226]/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#B11226] shadow-inner shadow-black/10">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#B11226]" />
          Clinic operations
        </div>

        <h1 className="text-4xl font-black tracking-tight text-[#B11226] [text-shadow:0_2px_4px_rgba(177,18,38,0.08),0_6px_18px_rgba(177,18,38,0.1)] sm:text-5xl">
          Clinic <span className="text-gray-900">management</span>
        </h1>

        <p className="mt-4 max-w-2xl font-custom text-base font-semibold leading-7 text-black/50 sm:text-lg">
          Manage doctors, appointments and availability at{" "}
          <span className="text-[#B11226]">{businessName}</span>.
        </p>
      </motion.header>

      <motion.div variants={staggerContainer} className="mt-6 space-y-6">

      <motion.div
        variants={springItem as Variants}
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-black/5 bg-white p-1.5 shadow-sm sm:grid-cols-4 sm:gap-2 sm:p-2"
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);

              if (
                tab === "Appointments" ||
                tab === "Doctors" ||
                tab === "Availability" ||
                tab === "Doctor Leaves"
              ) {
                fetchDoctors();
              }

              if (tab === "Doctor Leaves") {
                fetchDoctorLeaves();
              }
            }}
            className={`min-w-0 w-full whitespace-nowrap rounded-xl px-2 py-2.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
              activeTab === tab
                ? "bg-[#B11226] text-white shadow-sm"
                : "text-gray-600 hover:bg-[#F5EBD0]/60 hover:text-[#B11226]"
            }`}
          >
            {tab}
          </button>
        ))}
      </motion.div>

      {/* Doctor appointments and status update */}
      {activeTab === "Appointments" && (
        <motion.div
          key="appointments"
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="space-y-6"
        >
          <motion.section
            variants={staggerContainer}
            className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
          >
            {summary.map(({ label, count, icon: Icon, iconClass }) => (
              <motion.article
                key={label}
                variants={springItem as Variants}
                className="rounded-2xl border border-black/5 bg-white p-4 shadow-[0_12px_35px_rgba(80,45,20,0.05)] transition-all duration-200 hover:scale-103 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-black/50">
                      {label}
                    </p>
                    <p className="mt-2 text-3xl font-black tracking-tight text-gray-900">
                      {count}
                    </p>
                  </div>

                  <span className={`rounded-xl p-2.5 ${iconClass}`}>
                    <Icon size={19} />
                  </span>
                </div>
              </motion.article>
            ))}
          </motion.section>

          <motion.div
            variants={springItem as Variants}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-black/5 bg-white/70 p-4 sm:flex-row sm:items-center sm:p-5"
          >
            <div>
              <h2 className="font-bold text-gray-900">
                Clinic appointment board
              </h2>
              <p className="mt-1 text-sm text-black/50">
                Appointments update automatically every few seconds.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="w-full sm:w-64">
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Filter by doctor
                </label>

                <select
                  value={selectedAppointmentDoctorId}
                  onChange={(e) =>
                    setSelectedAppointmentDoctorId(e.target.value)
                  }
                  className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm font-medium text-gray-800 outline-none focus:border-[#B11226]"
                >
                  <option value="ALL">All Doctors</option>

                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await fetchAppointments();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                disabled={refreshing}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#B11226]/20 bg-white px-4 py-2 text-sm font-semibold text-[#B11226] transition hover:-translate-y-0.5 hover:bg-[#F5EBD0]/40 disabled:cursor-wait disabled:opacity-70"
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? "animate-spin" : ""}
                />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </motion.div>

          {renderSection(
            "Active appointments",
            "Appointments waiting to start or currently underway",
            filteredActiveAppointments,
            "No active appointments right now.",
          )}

          {renderSection(
            "Completed appointments",
            "Successfully completed visits",
            filteredCompletedAppointments,
            "No completed appointments yet.",
          )}

          {renderSection(
            "Past appointments",
            "Cancelled, expired or no-show appointments",
            filteredPastAppointments,
            "No past appointments.",
          )}
        </motion.div>
      )}

      {/* Doctors List and Edit */}
      {activeTab === "Doctors" && (
        <motion.section
          key="doctors"
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm"
        >
          <motion.div
            variants={springItem as Variants}
            className="flex flex-col gap-5 border-b border-stone-100 bg-linear-to-br from-[#fffaf2] via-white to-white px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-7"
          >
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#B11226]/8 text-[#B11226]">
                <Stethoscope size={22} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-gray-900">
                    Your doctors
                  </h2>
                  <span className="rounded-full bg-[#F5EBD0] px-2.5 py-1 text-xs font-bold text-[#9A1828]">
                    {doctors.length}{" "}
                    {doctors.length === 1 ? "doctor" : "doctors"}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-gray-500">
                  Manage your clinic’s care team and consultation details.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingDoctorId(null);
                setDoctorForm({
                  name: "",
                  specialization: "",
                  qualification: "",
                  experience: "",
                  consultationFee: "0",
                });
                setShowDoctorForm(true);
              }}
              className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#B11226] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8f0e1e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 sm:shrink-0"
            >
              <Plus
                size={18}
                className="transition-transform duration-200 group-hover:rotate-90"
              />
              Add doctor
            </button>
          </motion.div>

          <div className="p-5 sm:p-7">
            {showDoctorForm && (
              <motion.form
                initial="hidden"
                animate="show"
                variants={springItem as Variants}
                onSubmit={
                  editingDoctorId ? handleUpdateDoctor : handleCreateDoctor
                }
                className="mb-7 rounded-2xl border border-[#B11226]/15 bg-[#fffaf5] p-5 sm:p-6"
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B11226]">
                      {editingDoctorId ? "Edit team member" : "New team member"}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-gray-900">
                      {editingDoctorId ? "Edit doctor" : "Add a doctor"}
                    </h3>
                  </div>
                  <span className="hidden size-10 items-center justify-center rounded-xl bg-white text-[#B11226] shadow-sm sm:flex">
                    <Stethoscope size={19} />
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium text-gray-700">
                    Doctor name
                    <input
                      type="text"
                      placeholder="e.g. Dr. Aditi Sharma"
                      value={doctorForm.name}
                      onChange={(e) =>
                        setDoctorForm({ ...doctorForm, name: e.target.value })
                      }
                      className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-normal text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/8"
                      required
                    />
                  </label>

                  <label className="grid gap-1.5 text-sm font-medium text-gray-700">
                    Specialization
                    <input
                      type="text"
                      placeholder="e.g. Cardiology"
                      value={doctorForm.specialization}
                      onChange={(e) =>
                        setDoctorForm({
                          ...doctorForm,
                          specialization: e.target.value,
                        })
                      }
                      className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-normal text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/8"
                      required
                    />
                  </label>

                  <label className="grid gap-1.5 text-sm font-medium text-gray-700">
                    <span className="flex items-center justify-between">
                      Qualification
                      <span className="font-normal text-gray-400">
                        Optional
                      </span>
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. MBBS, MD"
                      value={doctorForm.qualification}
                      onChange={(e) =>
                        setDoctorForm({
                          ...doctorForm,
                          qualification: e.target.value,
                        })
                      }
                      className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-normal text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/8"
                    />
                  </label>

                  <label className="grid gap-1.5 text-sm font-medium text-gray-700">
                    <span className="flex items-center justify-between">
                      Experience
                      <span className="font-normal text-gray-400">Years</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 8"
                      value={doctorForm.experience}
                      onChange={(e) =>
                        setDoctorForm({
                          ...doctorForm,
                          experience: e.target.value,
                        })
                      }
                      className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-normal text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/8"
                    />
                  </label>

                  <label className="grid gap-1.5 text-sm font-medium text-gray-700 sm:col-span-2">
                    <span className="flex items-center justify-between sm:max-w-[calc(50%-0.5rem)]">
                      Consultation fee
                      <span className="font-normal text-gray-400">INR (₹)</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={doctorForm.consultationFee}
                      onChange={(e) =>
                        setDoctorForm({
                          ...doctorForm,
                          consultationFee: e.target.value,
                        })
                      }
                      className="min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-normal text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/8 sm:max-w-[calc(50%-0.5rem)]"
                      required
                    />
                  </label>
                </div>

                <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDoctorForm(false);
                      setEditingDoctorId(null);
                    }}
                    className="min-h-11 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingDoctor}
                    className="min-h-11 rounded-xl bg-[#B11226] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8f0e1e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingDoctor
                      ? "Saving..."
                      : editingDoctorId
                        ? "Update doctor"
                        : "Save doctor"}
                  </button>
                </div>
              </motion.form>
            )}
            {doctorsLoading ? (
              <div
                className="grid gap-4 md:grid-cols-2"
                aria-label="Loading doctors"
                role="status"
              >
                {[0, 1].map((item) => (
                  <div
                    key={item}
                    className="animate-pulse rounded-2xl border border-stone-200 p-5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="size-12 rounded-2xl bg-stone-100" />
                      <span className="grid flex-1 gap-2">
                        <span className="h-4 w-2/5 rounded bg-stone-100" />
                        <span className="h-3 w-1/3 rounded bg-stone-100" />
                      </span>
                    </div>
                    <span className="mt-6 block h-3 w-3/4 rounded bg-stone-100" />
                    <span className="mt-3 block h-3 w-1/2 rounded bg-stone-100" />
                  </div>
                ))}
              </div>
            ) : doctors.length === 0 ? (
              <motion.div
                variants={springItem as Variants}
                className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 px-5 py-12 text-center sm:py-14"
              >
                <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                  <Users size={24} />
                </span>
                <h3 className="mt-4 text-base font-bold text-gray-900">
                  Your care team starts here
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-gray-500">
                  Add your first doctor to keep specialties, qualifications, and
                  consultation fees all in one place.
                </p>
                <button
                  type="button"
                  onClick={() => setShowDoctorForm(true)}
                  className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#B11226] transition hover:bg-[#B11226]/6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2"
                >
                  <Plus size={17} />
                  Add your first doctor
                </button>
              </motion.div>
            ) : (
              <motion.div
                variants={staggerContainer}
                className="grid gap-4 md:grid-cols-2"
              >
                {doctors.map((doctor) => (
                  <motion.article
                    key={doctor.id}
                    variants={springItem as Variants}
                    className="group rounded-2xl border border-stone-200/80 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#B11226]/20 hover:shadow-[0_12px_32px_-20px_rgba(177,18,38,0.28)]"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-[#F5EBD0] to-[#f8e6e5] text-lg font-bold text-[#B11226]">
                        {doctor.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="truncate font-bold text-gray-900">
                            {doctor.name}
                          </h3>
                          <span
                            className={` inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold  ${
                              doctor.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                doctor.isActive
                                  ? "bg-emerald-500"
                                  : "bg-gray-400"
                              }`}
                            />
                            {doctor.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-[#B11226]">
                          {doctor.specialization}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex min-h-10 items-center gap-2 border-t border-stone-100 pt-4 text-sm text-gray-500">
                      <BadgeCheck
                        size={16}
                        className="shrink-0 text-gray-400"
                      />
                      <span className="truncate">
                        {doctor.qualification || "Qualification not specified"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-gray-400">
                          Experience
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-gray-700">
                          {doctor.experience ?? 0} years
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-gray-400">
                          Consultation
                        </p>
                        <p className="mt-0.5 text-lg font-bold tracking-tight text-[#B11226]">
                          ₹{doctor.consultationFee}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingDoctorId(doctor.id);

                        setDoctorForm({
                          name: doctor.name,
                          specialization: doctor.specialization,
                          qualification: doctor.qualification ?? "",
                          experience: doctor.experience?.toString() ?? "",
                          consultationFee: doctor.consultationFee.toString(),
                        });

                        setShowDoctorForm(true);
                      }}
                      className="flex justify-center gap-2  items-center mt-4 w-full rounded-xl border border-[#B11226]/20 px-4 py-2.5 text-sm font-semibold text-[#B11226] transition hover:bg-[#F5EBD0]/50"
                    >
                      <SquarePen size={16} />
                      Edit Doctor
                    </button>
                    <button
                      type="button"
                      disabled={savingDoctor}
                      onClick={async () => {
                        try {
                          setSavingDoctor(true);

                          const response = await fetch("/api/owner/doctors", {
                            method: "PATCH",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              doctorId: doctor.id,
                              isActive: !doctor.isActive,
                            }),
                          });

                          const result = await response.json();

                          if (!response.ok || !result.success) {
                            throw new Error(
                              result.message ||
                                "Failed to update doctor status.",
                            );
                          }

                          toast.success(
                            doctor.isActive
                              ? "Doctor deactivated."
                              : "Doctor activated.",
                          );

                          await fetchDoctors();
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Unable to update status.",
                          );
                        } finally {
                          setSavingDoctor(false);
                        }
                      }}
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      {doctor.isActive
                        ? "Deactivate Doctor"
                        : "Activate Doctor"}
                    </button>
                  </motion.article>
                ))}
              </motion.div>
            )}
          </div>
        </motion.section>
      )}

      {/* Doctor availability */}
      {activeTab === "Availability" && (
        <motion.section
          key="availability"
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm"
        >
          <motion.div
            variants={springItem as Variants}
            className="border-b border-stone-200/80 bg-linear-to-r from-[#fffaf5] via-white to-[#F5EBD0]/45 px-5 py-6 sm:px-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                  <Clock3 size={22} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B11226]">
                    Clinic hours
                  </p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                    Doctor Availability
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Set the days and hours patients can book appointments.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#B11226]/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-600">
                <CalendarDays size={15} className="text-[#B11226]" />
                Weekly schedule
              </span>
            </div>
          </motion.div>

          <div className="space-y-8 p-5 sm:p-7">
            <motion.div
              variants={springItem as Variants}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] sm:items-end"
            >
              <div>
                <label
                  htmlFor="availability-doctor"
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Choose a doctor
                </label>
                <p className="text-xs leading-5 text-gray-500">
                  Availability is managed separately for each doctor.
                </p>
              </div>
              <select
                id="availability-doctor"
                value={selectedDoctorId}
                onChange={(e) => {
                  const doctorId = e.target.value;
                  setSelectedDoctorId(doctorId);
                  setDoctorSchedules([]);

                  if (doctorId) {
                    fetchDoctorAvailability(doctorId);
                  }
                }}
                disabled={doctorsLoading}
                className="min-h-12 w-full rounded-xl border border-stone-200 bg-white px-4 text-sm text-gray-800 shadow-sm outline-none transition focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10 disabled:cursor-not-allowed disabled:bg-stone-50"
              >
                <option value="">
                  {doctorsLoading ? "Loading doctors..." : "Choose a doctor"}
                </option>
                {doctors
                  .filter((doctor) => doctor.isActive)
                  .map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name} — {doctor.specialization}
                    </option>
                  ))}
              </select>
            </motion.div>

            {selectedDoctorId ? (
              <motion.div
                initial="hidden"
                animate="show"
                variants={staggerContainer}
                className="border-t border-stone-100 pt-7"
              >
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">
                      Weekly schedule
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      Turn a day off or adjust the appointment hours.
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
                    Monday – Sunday
                  </span>
                </div>

                {availabilityLoading ? (
                  <div
                    className="space-y-3"
                    role="status"
                    aria-label="Loading doctor schedule"
                  >
                    {[0, 1, 2, 3].map((item) => (
                      <div
                        key={item}
                        className="h-22 animate-pulse rounded-2xl bg-stone-100"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[
                      "Monday",
                      "Tuesday",
                      "Wednesday",
                      "Thursday",
                      "Friday",
                      "Saturday",
                      "Sunday",
                    ].map((day, index) => {
                      const schedule = doctorSchedules.find(
                        (item) => item.dayOfWeek === index + 1,
                      );

                      if (!schedule) return null;

                      const dayId = day.toLowerCase();

                      return (
                        <motion.div
                          key={day}
                          variants={springItem as Variants}
                          className={`grid gap-4 rounded-2xl border p-4 transition sm:grid-cols-[minmax(140px,0.8fr)_minmax(130px,0.7fr)_minmax(240px,1.5fr)] sm:items-center sm:px-5 ${
                            schedule.isAvailable
                              ? "border-stone-200 bg-white"
                              : "border-stone-100 bg-stone-50/80"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold uppercase ${
                                schedule.isAvailable
                                  ? "bg-[#F5EBD0] text-[#B11226]"
                                  : "bg-stone-200 text-gray-500"
                              }`}
                            >
                              {day.slice(0, 3)}
                            </span>
                            <span className="font-semibold text-gray-900">
                              {day}
                            </span>
                          </div>

                          <label
                            htmlFor={`availability-${dayId}`}
                            className="inline-flex w-fit cursor-pointer items-center gap-2.5"
                          >
                            <input
                              id={`availability-${dayId}`}
                              type="checkbox"
                              checked={schedule.isAvailable}
                              onChange={(e) => {
                                const isAvailable = e.target.checked;

                                setDoctorSchedules((previous) =>
                                  previous.map((item) =>
                                    item.dayOfWeek === index + 1
                                      ? {
                                          ...item,
                                          isAvailable,
                                          startTime: isAvailable
                                            ? "09:00"
                                            : null,
                                          endTime: isAvailable ? "17:00" : null,
                                        }
                                      : item,
                                  ),
                                );
                              }}
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`relative h-6 w-11 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-[#B11226]/20 ${
                                schedule.isAvailable
                                  ? "bg-[#B11226]"
                                  : "bg-stone-300"
                              }`}
                            >
                              <span
                                className={`absolute left-1 top-1 size-4 rounded-full bg-white shadow-sm transition-transform ${
                                  schedule.isAvailable
                                    ? "translate-x-5"
                                    : "translate-x-0"
                                }`}
                              />
                            </span>
                            <span className="text-sm font-medium text-gray-700">
                              {schedule.isAvailable ? "Available" : "Day off"}
                            </span>
                          </label>

                          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
                            <label className="grid min-w-0 gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                                From
                              </span>
                              <input
                                type="time"
                                aria-label={`${day} start time`}
                                value={schedule.startTime ?? ""}
                                disabled={!schedule.isAvailable}
                                onChange={(e) =>
                                  setDoctorSchedules((previous) =>
                                    previous.map((item) =>
                                      item.dayOfWeek === index + 1
                                        ? {
                                            ...item,
                                            startTime: e.target.value || null,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10 disabled:cursor-not-allowed disabled:border-stone-100 disabled:bg-stone-100 disabled:text-gray-400"
                              />
                            </label>
                            <span className="pb-3 text-xs font-medium text-gray-400">
                              to
                            </span>
                            <label className="grid min-w-0 gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                                Until
                              </span>
                              <input
                                type="time"
                                aria-label={`${day} end time`}
                                value={schedule.endTime ?? ""}
                                disabled={!schedule.isAvailable}
                                onChange={(e) =>
                                  setDoctorSchedules((previous) =>
                                    previous.map((item) =>
                                      item.dayOfWeek === index + 1
                                        ? {
                                            ...item,
                                            endTime: e.target.value || null,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10 disabled:cursor-not-allowed disabled:border-stone-100 disabled:bg-stone-100 disabled:text-gray-400"
                              />
                            </label>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-6 flex justify-end border-t border-stone-100 pt-5">
                  <button
                    type="button"
                    onClick={handleSaveAvailability}
                    disabled={savingAvailability || availabilityLoading}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#B11226] px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8F0E1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    <Save size={16} />
                    {savingAvailability ? "Saving..." : "Save availability"}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                variants={springItem as Variants}
                className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-5 py-8 text-center"
              >
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                  <Stethoscope size={21} />
                </span>
                <p className="mt-3 text-sm font-semibold text-gray-800">
                  Select a doctor to get started
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Their weekly schedule will appear here.
                </p>
              </motion.div>
            )}
          </div>
        </motion.section>
      )}

      {/* Doctor leave management section */}
      {activeTab === "Doctor Leaves" && (
        <motion.section
          key="doctor-leaves"
          initial="hidden"
          animate="show"
          variants={staggerContainer}
          className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm"
        >
          <motion.div
            variants={springItem as Variants}
            className="border-b border-stone-200/80 bg-linear-to-r from-[#fffaf5] via-white to-[#F5EBD0]/45 px-5 py-6 sm:px-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                  <CalendarDays size={22} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B11226]">
                    Planned time off
                  </p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                    Doctor Leaves
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Block dates when a doctor is unavailable for appointments.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#B11226]/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-600">
                <span className="size-2 rounded-full bg-[#B11226]" />
                Date-specific
              </span>
            </div>
          </motion.div>

          <div className="space-y-8 p-5 sm:p-7">
            <motion.div
              variants={springItem as Variants}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] sm:items-end"
            >
              <div>
                <label
                  htmlFor="leave-doctor"
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Choose a doctor
                </label>
                <p className="text-xs leading-5 text-gray-500">
                  View and manage leave dates for one doctor at a time.
                </p>
              </div>
              <select
                id="leave-doctor"
                value={selectedLeaveDoctorId}
                onChange={(e) => setSelectedLeaveDoctorId(e.target.value)}
                disabled={doctorsLoading}
                className="min-h-12 w-full rounded-xl border border-stone-200 bg-white px-4 text-sm text-gray-800 shadow-sm outline-none transition focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10 disabled:cursor-not-allowed disabled:bg-stone-50"
              >
                <option value="">
                  {doctorsLoading ? "Loading doctors..." : "Choose a doctor"}
                </option>
                {doctors
                  .filter((doctor) => doctor.isActive)
                  .map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name} — {doctor.specialization}
                    </option>
                  ))}
              </select>
            </motion.div>

            {selectedLeaveDoctorId ? (
              <motion.div
                initial="hidden"
                animate="show"
                variants={staggerContainer}
                className="grid gap-6 border-t border-stone-100 pt-7 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)]"
              >
                <motion.div
                  variants={springItem as Variants}
                  className="h-fit rounded-2xl border border-stone-200 bg-[#fffaf5] p-5 sm:p-6"
                >
                  <div className="mb-5 flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#B11226] shadow-sm">
                      <Plus size={19} />
                    </span>
                    <div>
                      <h3 className="font-bold text-gray-900">
                        Schedule a day off
                      </h3>
                      <p className="mt-1 text-sm leading-5 text-gray-500">
                        Patients won’t be able to book this date.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="leave-date"
                        className="mb-2 block text-sm font-semibold text-gray-700"
                      >
                        Leave date
                      </label>
                      <input
                        id="leave-date"
                        type="date"
                        value={leaveDate}
                        min={new Date().toISOString().split("T")[0]}
                        onChange={(e) => setLeaveDate(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-stone-200 bg-white px-4 text-sm text-gray-800 outline-none transition focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="leave-reason"
                        className="mb-2 flex items-center justify-between text-sm font-semibold text-gray-700"
                      >
                        Reason
                        <span className="text-xs font-normal text-gray-400">
                          Optional
                        </span>
                      </label>
                      <input
                        id="leave-reason"
                        type="text"
                        value={leaveReason}
                        onChange={(e) => setLeaveReason(e.target.value)}
                        placeholder="e.g. Personal leave"
                        maxLength={500}
                        className="min-h-12 w-full rounded-xl border border-stone-200 bg-white px-4 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#B11226] focus:ring-4 focus:ring-[#B11226]/10"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleAddDoctorLeave}
                      disabled={savingLeave || !leaveDate}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#B11226] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8F0E1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B11226] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Save size={16} />
                      {savingLeave ? "Adding leave..." : "Add leave date"}
                    </button>
                  </div>
                </motion.div>

                <div>
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        Scheduled leaves
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Upcoming dates marked unavailable.
                      </p>
                    </div>
                    {!leavesLoading && (
                      <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
                        {
                          doctorLeaves.filter(
                            (leave) =>
                              leave.doctor.id === selectedLeaveDoctorId,
                          ).length
                        }{" "}
                        scheduled
                      </span>
                    )}
                  </div>

                  {leavesLoading ? (
                    <div
                      className="space-y-3"
                      role="status"
                      aria-label="Loading doctor leaves"
                    >
                      {[0, 1, 2].map((item) => (
                        <div
                          key={item}
                          className="h-22 animate-pulse rounded-2xl bg-stone-100"
                        />
                      ))}
                    </div>
                  ) : doctorLeaves.filter(
                      (leave) => leave.doctor.id === selectedLeaveDoctorId,
                    ).length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-5 py-9 text-center">
                      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-white text-[#B11226] shadow-sm">
                        <CalendarDays size={21} />
                      </span>
                      <p className="mt-3 text-sm font-semibold text-gray-800">
                        No leave dates yet
                      </p>
                      <p className="mt-1 text-sm text-gray-500">
                        Any dates you add will appear here.
                      </p>
                    </div>
                  ) : (
                    <motion.div
                      variants={staggerContainer}
                      className="space-y-3"
                    >
                      {doctorLeaves
                        .filter(
                          (leave) => leave.doctor.id === selectedLeaveDoctorId,
                        )
                        .map((leave) => (
                          <motion.div
                            key={leave.id}
                            variants={springItem as Variants}
                            className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-[#B11226]/20 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
                          >
                            <div className="flex min-w-0 items-center gap-4">
                              <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#F5EBD0]/70 text-[#B11226]">
                                <CalendarDays size={17} />
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-900">
                                  {new Date(leave.date).toLocaleDateString(
                                    "en-IN",
                                    {
                                      day: "2-digit",
                                      month: "long",
                                      year: "numeric",
                                      timeZone: "UTC",
                                    },
                                  )}
                                </p>
                                <p className="mt-1 truncate text-sm text-gray-500">
                                  {leave.reason || "No reason provided"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <span className="rounded-full bg-[#F5EBD0]/60 px-3 py-1.5 text-xs font-semibold text-[#8F0E1E]">
                                On leave
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteDoctorLeave(leave.id)
                                }
                                disabled={deletingLeaveId === leave.id}
                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash size={15} />
                                {deletingLeaveId === leave.id
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>
                            </div>
                          </motion.div>
                        ))}
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                variants={springItem as Variants}
                className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-5 py-8 text-center"
              >
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226]">
                  <CalendarDays size={21} />
                </span>
                <p className="mt-3 text-sm font-semibold text-gray-800">
                  Select a doctor to manage leave
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Their scheduled unavailable dates will appear here.
                </p>
              </motion.div>
            )}
          </div>
        </motion.section>
      )}
      </motion.div>
    </motion.div>
  </motion.main>
  );
}
