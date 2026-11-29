import { Suspense } from "react";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getBusinessDetails } from "@/services/business.service";
import Spinner from "@/components/layout/Spineer";
import RepairManagement from "@/components/owner/RepairManagement";

type Props = {
  params: Promise<{
    businessId: string;
  }>;
};

async function RepairPageData({ params }: Props) {
  const session = await auth();

  if (!session?.user) redirect("/login");
  if (session.user.accountType !== "BUSINESS_OWNER") redirect("/");

  const { businessId } = await params;
  const business = await getBusinessDetails(businessId, session.user.id);

  if (!business) notFound();
  if (business.category !== "REPAIR") notFound();

  return (
    <main className="mt-25 min-h-screen">
      <div className="mx-auto max-w-7xl">
        <header className="rounded-3xl border border-black/5 bg-white/50 p-5 shadow-[0_20px_60px_rgba(80,45,20,0.07)] backdrop-blur-sm sm:p-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#B11226]/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#B11226]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#B11226]" />
            Repair operations
          </div>

          <h1 className="text-4xl font-black tracking-tight text-[#B11226] sm:text-5xl">
            Repair <span className="text-gray-900">Management</span>
          </h1>

          <p className="font-custom mt-4 max-w-2xl text-base font-semibold leading-7 text-black/50 sm:text-lg">
            Manage repair jobs at{" "}
            <span className="text-[#B11226]">{business.name}</span>. Track
            customer repairs and update their progress.
          </p>
        </header>

        <RepairManagement businessId={business.id} />
      </div>
    </main>
  );
}

export default function RepairPage({ params }: Props) {
  return (
    <Suspense fallback={<Spinner />}>
      <RepairPageData params={params} />
    </Suspense>
  );
}
