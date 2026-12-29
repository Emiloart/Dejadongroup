"use client";

import { useState } from "react";
import { BusinessCard } from "@/components/business-card";
import { GlidingPills } from "@/components/gliding-pills";
import { businesses } from "@/lib/site-data";

const divisions = [
  { value: "all", label: "All businesses" },
  ...businesses.map(({ slug, name }) => ({ value: slug, label: name }))
];

export function BusinessDirectory() {
  const [division, setDivision] = useState("all");
  const all = division === "all";
  return (
    <div className="mt-6">
      <GlidingPills name="division" legend="Business division" options={divisions} value={division} onChange={setDivision} />
      <div className={`mt-6 grid gap-6 ${all ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
        {businesses.filter((item) => all || item.slug === division).map((business) => (
          <BusinessCard key={business.slug} business={business} showSections featured={!all} />
        ))}
      </div>
    </div>
  );
}
