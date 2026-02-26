'use client';

import OfficeDocumentReview from '@/app/components/OfficeDocumentReview';

export default function AssociateDeanDocumentPage() {
  return (
    <OfficeDocumentReview
      allowedRole="ASSOCIATE_DEAN_SW"
      accentColor="purple"
      dashboardPath="/dashboard/office/associate-dean"
      profilePath="/dashboard/office/associate-dean/profile"
    />
  );
}
