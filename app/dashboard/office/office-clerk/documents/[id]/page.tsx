'use client';

import OfficeDocumentReview from '@/app/components/OfficeDocumentReview';

export default function OfficeClerkDocumentPage() {
  return (
    <OfficeDocumentReview
      allowedRole="OFFICE_CLERK"
      accentColor="blue"
      dashboardPath="/dashboard/office/office-clerk"
      profilePath="/dashboard/office/office-clerk/profile"
    />
  );
}
