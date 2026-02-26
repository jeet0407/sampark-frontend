'use client';

import OfficeDocumentReview from '@/app/components/OfficeDocumentReview';

export default function DeanDocumentPage() {
  return (
    <OfficeDocumentReview
      allowedRole="DEAN_SW"
      accentColor="blue-700"
      dashboardPath="/dashboard/office/dean"
      profilePath="/dashboard/office/dean/profile"
    />
  );
}
