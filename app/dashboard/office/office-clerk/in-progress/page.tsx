import OfficeInProgressPage from '../../components/OfficeInProgressPage';

export default function OfficeClerkInProgress() {
  return (
    <OfficeInProgressPage
      allowedRoles={['OFFICE_CLERK']}
      documentHrefBase="/dashboard/office/office-clerk"
    />
  );
}
