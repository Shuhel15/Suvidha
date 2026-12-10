import { getPublicBusinesses } from "@/services/business.service";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Spinner from "@/components/layout/Spineer";
import BusinessDiscovery from "@/components/business/BusinessDiscovery";

export const metadata: Metadata = {
  title: "Businesses",
  description: "Businesses in your area.",
};

async function BusinessesContent() {
  await connection();

  const businesses = await getPublicBusinesses();

  return <BusinessDiscovery initialBusinesses={businesses} />;
}

export default function BusinessesPage() {
  return (
    <main className="min-h-screen  pb-24 pt-28 ">
      <div className="mx-auto max-w-6xl">
        <Suspense fallback={<Spinner />}>
          <BusinessesContent />
        </Suspense>
      </div>
    </main>
  );
}
