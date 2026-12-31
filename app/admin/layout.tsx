import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Forkom UMKM Kepuharjo",
  description: "Dashboard operasional Admin Forkom UMKM Kepuharjo.",
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
