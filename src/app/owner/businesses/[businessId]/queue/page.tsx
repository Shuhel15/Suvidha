import { Suspense } from "react";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getBusinessDetails } from "@/services/business.service";
import Spinner from "@/components/layout/Spineer";
import QueueManagement from "@/components/owner/QueueManagement";

type Props = {
  params: Promise<{
    businessId: string;
  }>;
};

async function QueuePageData({ params }: Props) {
  const session = await auth();

  if (!session?.user) redirect("/login");
  if (session.user.accountType !== "BUSINESS_OWNER") redirect("/");
  const { businessId } = await params;
  const business = await getBusinessDetails(businessId, session.user.id);
  if (!business) notFound();
  if (business.category !== "SALON") notFound();

  return (
    <main className="mt-25 min-h-screen">
      <div className="mx-auto max-w-7xl">
        <QueueManagement
          businessId={business.id}
          businessName={business.name}
          hasServices={business.services.length > 0}
        />
      </div>
    </main>
  );
}

export default function QueuePage({ params }: Props) {
  return (
    <Suspense fallback={<Spinner />}>
      <QueuePageData params={params} />
    </Suspense>
  );
}
