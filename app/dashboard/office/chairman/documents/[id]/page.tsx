'use client';

import OfficeDocumentReview from '@/app/components/OfficeDocumentReview';

export default function ChairmanDocumentPage() {
  return (
    <OfficeDocumentReview
      allowedRole="CHAIRMAN_F_SW"
      accentColor="indigo"
      dashboardPath="/dashboard/office/chairman"
      profilePath="/dashboard/office/chairman/profile"
    />
  );
}
