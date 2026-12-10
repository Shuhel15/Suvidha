
import { Suspense } from "react";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getBusinessDetails } from "@/services/business.service";
import Spinner from "@/components/layout/Spineer";
import ClinicManagement from "@/components/owner/ClinicManagement";

type Props = {
  params: Promise<{
    businessId: string;
  }>;
};

async function ClinicPageData({ params }: Props) {
  const session = await auth();

  if (!session?.user) redirect("/login");
  if (session.user.accountType !== "BUSINESS_OWNER") redirect("/");

  const { businessId } = await params;

  const business = await getBusinessDetails(
    businessId,
    session.user.id
  );

  if (!business) notFound();
  if (business.category !== "CLINIC") notFound();

  return (

<ClinicManagement
  businessId={business.id}
  businessName={business.name}
/>

  );
}

export default function ClinicPage({ params }: Props) {
  return (
    <Suspense fallback={<Spinner />}>
      <ClinicPageData params={params} />
    </Suspense>
  );
}
