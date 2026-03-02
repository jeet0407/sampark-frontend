import OfficeSidebar from '@/app/components/OfficeSidebar';

export default function AssociateDeanLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <OfficeSidebar
        basePath="/dashboard/office/associate-dean"
        title="Associate Dean SW"
      />
      <main className="flex-1 min-w-0 overflow-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pl-16 lg:pl-8">
          {children}
        </div>
      </main>
    </div>
  );
}
