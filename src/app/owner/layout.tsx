import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
