import type { Metadata } from "next";
import { HomeV2 } from "@/components/home-v2/home-v2";

export const metadata: Metadata = {
  title: "Home V2 — new home page test",
  description:
    "Test scaffold for the new home page: a blank canvas for prototyping the successor to the current landing sequence.",
};

export default function HomeV2Page() {
  return <HomeV2 />;
}
