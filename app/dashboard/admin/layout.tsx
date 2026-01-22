import AdminSidebar from "@/app/components/admin/AdminSidebar";
import ProtectedAdmin from "@/app/components/admin/ProtectedAdmin";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedAdmin>
      <div className="flex min-h-screen">
        <AdminSidebar />
        <main className="flex-1 bg-gray-50 p-6">
          {children}
        </main>
      </div>
    </ProtectedAdmin>
  );
}
