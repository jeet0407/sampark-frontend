import AdminSidebar from '@/app/components/admin/AdminSidebar';
import ProtectedRoute from '@/app/components/ProtectedRoute';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
      <div className="flex h-screen overflow-hidden">
        <AdminSidebar />
        <main className="flex-1 bg-gray-50 overflow-y-auto">{children}</main>
      </div>
    </ProtectedRoute>
  );
}