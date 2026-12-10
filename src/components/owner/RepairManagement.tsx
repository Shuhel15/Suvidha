"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle,
  ClipboardList,
  Clock3,
  Hammer,
  PackageCheck,
  Phone,
  RefreshCw,
  Search,
  UserRound,
  Wrench,
  XCircle,
} from "lucide-react";
import { motion, type Variants } from "framer-motion";
import { staggerContainer, springItem } from "@/components/layout/animation";

type RepairStatus =
  | "RECEIVED"
  | "DIAGNOSING"
  | "IN_REPAIR"
  | "READY_FOR_PICKUP"
  | "COLLECTED"
  | "CANCELLED";

type RepairJob = {
  id: string;
  jobNumber: number;
  status: RepairStatus;
  createdAt: string;
  itemName: string | null;
  issue: string | null;
  customer: {
    id: string;
    name: string;
    phone: string;
  };
  service: {
    id: string;
    name: string;
  } | null;
};

type RepairManagementProps = {
  businessId: string;
  businessName: string;
};

export default function RepairManagement({
  businessId,
  businessName,
}: RepairManagementProps) {
  const [jobs, setJobs] = useState<RepairJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRepairJobs = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/owner/repairs?businessId=${businessId}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch repair jobs.");
      }

      setJobs(result.data.repairJobs ?? []);
    } catch (error) {
      console.error("Repair jobs fetch error:", error);

      toast.error(
        error instanceof Error ? error.message : "Unable to load repair jobs.",
      );
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    let ignore = false;

    async function loadRepairJobs() {
      try {
        const response = await fetch(
          `/api/owner/repairs?businessId=${businessId}`,
          { cache: "no-store" },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to fetch repair jobs.");
        }

        if (!ignore) {
          setJobs(result.data.repairJobs ?? []);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Repair jobs fetch error:", error);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadRepairJobs();

    const intervalId = setInterval(loadRepairJobs, 5000);

    return () => {
      ignore = true;
      clearInterval(intervalId);
    };
  }, [businessId]);

  const receivedJobs = jobs.filter((job) => job.status === "RECEIVED");
  const diagnosingJobs = jobs.filter((job) => job.status === "DIAGNOSING");
  const inRepairJobs = jobs.filter((job) => job.status === "IN_REPAIR");
  const readyForPickupJobs = jobs.filter(
    (job) => job.status === "READY_FOR_PICKUP",
  );
  const pastJobs = jobs.filter(
    (job) => job.status === "COLLECTED" || job.status === "CANCELLED",
  );

  const updateRepairStatus = async (jobId: string, status: RepairStatus) => {
    try {
      const response = await fetch("/api/owner/repairs", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jobId, status }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update repair status.");
      }

      toast.success("Repair status updated successfully.");
      await fetchRepairJobs();
    } catch (error) {
      console.error("Repair status update error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update repair status.",
      );
    }
  };

  if (loading) {
    return (
      <div className="mt-25 flex min-h-64 flex-col items-center justify-center rounded-3xl border border-black/5 bg-white shadow-[0_12px_35px_rgba(80,45,20,0.06)]">
        <RefreshCw className="h-7 w-7 animate-spin text-[#B11226]" />
        <p className="mt-4 text-sm font-semibold text-black/55">
          Loading repair jobs...
        </p>
      </div>
    );
  }

  const inProgressCount = diagnosingJobs.length + inRepairJobs.length;

  const summary = [
    {
      label: "Received",
      count: receivedJobs.length,
      note: "Waiting for diagnosis",
      icon: ClipboardList,
      iconClass: "bg-[#F5EBD0] text-[#B11226]",
    },
    {
      label: "In progress",
      count: inProgressCount,
      note: "Diagnosis or repair underway",
      icon: Hammer,
      iconClass: "bg-amber-100 text-amber-800",
    },
    {
      label: "Ready for pickup",
      count: readyForPickupJobs.length,
      note: "Customers can collect",
      icon: PackageCheck,
      iconClass: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Total jobs",
      count: jobs.length,
      note: "All repair activity",
      icon: UserRound,
      iconClass: "bg-rose-100 text-rose-700",
    },
  ];

  const statusClass: Record<RepairStatus, string> = {
    RECEIVED: "bg-[#F5EBD0] text-[#8A641D]",
    DIAGNOSING: "bg-amber-100 text-amber-800",
    IN_REPAIR: "bg-[#B11226]/10 text-[#B11226]",
    READY_FOR_PICKUP: "bg-emerald-100 text-emerald-700",
    COLLECTED: "bg-gray-100 text-gray-600",
    CANCELLED: "bg-rose-100 text-rose-700",
  };

  const renderJob = (job: RepairJob) => (
    <motion.article
      key={job.id}
      variants={springItem as Variants}
      className="group relative overflow-hidden rounded-2xl border border-black/5 bg-white p-5 shadow-[0_12px_35px_rgba(80,45,20,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B11226]/20 hover:shadow-[0_18px_40px_rgba(80,45,20,0.1)]"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#B11226] via-[#D49A3A] to-[#B11226]/20" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5EBD0] text-[#B11226] shadow-inner shadow-black/10">
            <Wrench size={21} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-black/40">
              Repair job
            </p>
            <h3 className="mt-1 truncate text-base font-bold text-gray-900">
              Job #{job.jobNumber}
            </h3>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusClass[job.status]}`}
        >
          {job.status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[#F5EBD0]/45 p-3.5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
            Customer
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-gray-800">
            {job.customer.name}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-black/40">
            Item
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-gray-800">
            {job.itemName || job.service?.name || "Repair item"}
          </p>
        </div>
      </div>

      {job.issue && (
        <p className="mt-4 line-clamp-2 text-sm leading-5 text-black/60">
          <span className="font-semibold text-gray-800">Issue: </span>
          {job.issue}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-black/55">
        <p className="flex items-center gap-2">
          <Phone size={15} className="shrink-0 text-[#B11226]" />
          {job.customer.phone}
        </p>
        <p className="flex items-center gap-2">
          <CalendarDays size={15} className="shrink-0 text-[#B11226]" />
          {new Date(job.createdAt).toLocaleDateString("en-IN")}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-black/5 pt-4">
        {job.status === "RECEIVED" && (
          <button
            type="button"
            onClick={() => updateRepairStatus(job.id, "DIAGNOSING")}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-[#B11226] px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8f0e1e]"
          >
            <Search size={15} />
            Start diagnosis
          </button>
        )}

        {job.status === "DIAGNOSING" && (
          <button
            type="button"
            onClick={() => updateRepairStatus(job.id, "IN_REPAIR")}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-[#B11226] px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8f0e1e]"
          >
            <Wrench size={15} />
            Start repair
          </button>
        )}

        {job.status === "IN_REPAIR" && (
          <button
            type="button"
            onClick={() => updateRepairStatus(job.id, "READY_FOR_PICKUP")}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-[#B11226] px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-[#B11226]/15 transition hover:-translate-y-0.5 hover:bg-[#8f0e1e]"
          >
            <PackageCheck size={15} />
            Ready for pickup
          </button>
        )}

        {job.status === "READY_FOR_PICKUP" && (
          <button
            type="button"
            onClick={() => updateRepairStatus(job.id, "COLLECTED")}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-800"
          >
            <CheckCircle size={15} />
            Mark collected
          </button>
        )}

        {["RECEIVED", "DIAGNOSING", "IN_REPAIR"].includes(job.status) && (
          <button
            type="button"
            onClick={() => updateRepairStatus(job.id, "CANCELLED")}
            className="flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <XCircle size={15} />
            Cancel job
          </button>
        )}
      </div>
    </motion.article>
  );

  const renderJobSection = (
    title: string,
    description: string,
    sectionJobs: RepairJob[],
    icon: typeof Clock3,
    emptyMessage: string,
  ) => {
    const Icon = icon;

    return (
      <motion.section
        variants={springItem as Variants}
        className="rounded-3xl border border-black/5 bg-white p-5 shadow-[0_12px_35px_rgba(80,45,20,0.05)] sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#F5EBD0] p-2.5 text-[#B11226] shadow-inner shadow-black/10">
              <Icon size={19} />
            </div>
            <div>
              <h2 className="font-bold text-gray-900">{title}</h2>
              <p className="mt-0.5 text-xs text-black/45">{description}</p>
            </div>
          </div>
          <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-[#B11226]/10 px-2 text-sm font-bold text-[#B11226]">
            {sectionJobs.length}
          </span>
        </div>

        {sectionJobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#B11226]/20 bg-[#F5EBD0]/25 px-5 py-8 text-center">
            <p className="text-sm font-semibold text-gray-700">
              {emptyMessage}
            </p>
          </div>
        ) : (
          <motion.div
            variants={staggerContainer}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {sectionJobs.map(renderJob)}
          </motion.div>
        )}
      </motion.section>
    );
  };

  return (
    <motion.main
      className="mt-25 min-h-screen"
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
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#B11226]/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#B11226]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#B11226]" />
            Repair operations
          </div>

          <h1 className="text-4xl font-black tracking-tight text-[#B11226] sm:text-5xl">
            Repair <span className="text-gray-900">Management</span>
          </h1>

          <p className="font-custom mt-4 max-w-2xl text-base font-semibold leading-7 text-black/50 sm:text-lg">
            Manage repair jobs at{" "}
            <span className="text-[#B11226]">{businessName}</span>. Track
            customer repairs and update their progress.
          </p>
        </motion.header>

        <motion.div
          variants={staggerContainer}
          className="mt-7 space-y-7"
        >
          <motion.section
            variants={staggerContainer}
            className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
          >
            {summary.map(({ label, count, note, icon: Icon, iconClass }) => (
              <motion.article
                key={label}
                variants={springItem as Variants}
                className="rounded-2xl border border-black/5 bg-white p-4 shadow-[0_12px_35px_rgba(80,45,20,0.05)] transition-all duration-200 ease-in-out hover:scale-103 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-black/50">{label}</p>
                    <p className="mt-2 text-3xl font-black tracking-tight text-gray-900">
                      {count}
                    </p>
                  </div>
                  <span className={`rounded-xl p-2.5 ${iconClass}`}>
                    <Icon size={19} />
                  </span>
                </div>
                <p className="mt-3 hidden text-xs text-black/40 sm:block">{note}</p>
              </motion.article>
            ))}
          </motion.section>

          <motion.div
            variants={springItem as Variants}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-black/5 bg-white/70 p-4 sm:flex-row sm:items-center sm:px-5"
          >
            <div>
              <h2 className="font-bold text-gray-900">Today&apos;s repair board</h2>
              <p className="mt-1 text-sm text-black/50">
                Repair jobs update automatically every few seconds.
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                try {
                  await fetchRepairJobs();
                } finally {
                  setRefreshing(false);
                }
              }}
              disabled={refreshing}
              aria-busy={refreshing}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#B11226]/20 bg-white px-4 py-2 text-sm font-semibold text-[#B11226] transition hover:-translate-y-0.5 hover:border-[#B11226]/50 hover:bg-[#F5EBD0]/40 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </motion.div>

          {renderJobSection(
            "Received",
            "Repair jobs awaiting diagnosis",
            receivedJobs,
            ClipboardList,
            "No repair jobs waiting for diagnosis.",
          )}
          {renderJobSection(
            "Diagnosing",
            "Items currently being assessed",
            diagnosingJobs,
            Search,
            "No items are being diagnosed.",
          )}
          {renderJobSection(
            "In repair",
            "Repairs currently underway",
            inRepairJobs,
            Hammer,
            "No repairs are currently underway.",
          )}
          {renderJobSection(
            "Ready for pickup",
            "Completed repairs awaiting collection",
            readyForPickupJobs,
            PackageCheck,
            "No repairs are ready for pickup.",
          )}
          {renderJobSection(
            "Completed & past",
            "Collected or cancelled repair jobs",
            pastJobs,
            BadgeCheck,
            "No past repair jobs.",
          )}
        </motion.div>
      </motion.div>
    </motion.main>
  );
}
