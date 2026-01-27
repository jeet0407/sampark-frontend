import AdminSidebar from "@/app/components/admin/AdminSidebar";
import ProtectedAdmin from "@/app/components/admin/ProtectedAdmin";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedAdmin>
      <div className="flex h-screen overflow-hidden">
        <AdminSidebar />
        <main className="flex-1 bg-gray-50 overflow-y-auto">
          {children}
        </main>
      </div>
    </ProtectedAdmin>
  );
}
