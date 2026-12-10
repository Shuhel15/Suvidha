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
    <RepairManagement
      businessId={business.id}
      businessName={business.name}
    />
  );
}

export default function RepairPage({ params }: Props) {
  return (
    <Suspense fallback={<Spinner />}>
      <RepairPageData params={params} />
    </Suspense>
  );
}
