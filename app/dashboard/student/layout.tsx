import ProtectedRoute from '@/app/components/ProtectedRoute';

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={['STUDENT_HEAD']}>
      <div className="min-h-screen bg-gray-50">
        {/* Add student sidebar/header here */}
        <main>{children}</main>
      </div>
    </ProtectedRoute>
  );
}