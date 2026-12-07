import React from "react";
import { SearchClient } from "@/components/search/SearchClient";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; types?: string }>;
}) {
  const sp = await searchParams;
  return (
    <SearchClient
      initialQuery={sp.q?.trim() ?? ""}
      initialTypes={sp.types?.trim() ?? ""}
    />
  );
}
