"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type Service = {
  id: string;
  name: string;
};

type Props = {
  businessId: string;
  services: Service[];
};

export default function RepairBookingForm({ businessId, services }: Props) {
  const [itemName, setItemName] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [issue, setIssue] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<{
    id: string;
    jobNumber: number;
    itemName: string;
  } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/customer/repairs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          businessId,
          itemName,
          issue,
          ...(serviceId ? { serviceId } : {}),
          ...(estimatedCost ? { estimatedCost: Number(estimatedCost) } : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to create repair job.");
      }

      setBooking(result.data);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (booking) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6">
        <h3 className="text-lg font-bold text-green-800">
          Repair job booked successfully!
        </h3>

        <p className="mt-2 text-sm text-green-700">
          Job Number: #{booking.jobNumber}
        </p>

        <p className="mt-1 text-sm text-green-700">Item: {booking.itemName}</p>

        <Link
          href="/customer/dashboard"
          className="mt-4 inline-block rounded-xl bg-[#B11226] px-5 py-3 text-sm font-bold text-white"
        >
          Track Repair Job
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-[#E5DCC5] bg-white p-5 sm:p-6"
    >
      <div>
        <h3 className="text-xl font-bold text-gray-900">Book a Repair</h3>
        <p className="mt-1 text-sm text-gray-500">
          Tell us about the item you want to repair.
        </p>
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Item Name *
        </label>
        <input
          type="text"
          required
          minLength={2}
          maxLength={100}
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="e.g. HP Laptop"
          className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#B11226]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Select Service (Optional)
        </label>
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-[#B11226]"
        >
          <option value="">Select a service</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Describe the Problem *
        </label>
        <textarea
          required
          minLength={5}
          maxLength={1000}
          rows={4}
          value={issue}
          onChange={(e) => setIssue(e.target.value)}
          placeholder="Describe the issue with your item..."
          className="w-full resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#B11226]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Estimated Budget (Optional)
        </label>
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={estimatedCost}
          onChange={(e) => setEstimatedCost(e.target.value)}
          placeholder="Enter your estimated budget"
          className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#B11226]"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-[#B11226] px-5 py-3 font-bold text-white transition hover:bg-[#8F0E1E] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Repair Request"}
      </button>
    </form>
  );
}
