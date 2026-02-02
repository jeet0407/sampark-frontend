import ProtectedRoute from '@/app/components/ProtectedRoute';

export default function FacultyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={['FACULTY', 'SUPER_ADMIN']}>
      <div className="min-h-screen bg-gray-50">
        {/* Add faculty sidebar/header here */}
        <main>{children}</main>
      </div>
    </ProtectedRoute>
  );
}