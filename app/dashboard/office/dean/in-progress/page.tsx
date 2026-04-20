import OfficeInProgressPage from '../../components/OfficeInProgressPage';

export default function DeanInProgress() {
  return (
    <OfficeInProgressPage
      allowedRoles={['DEAN_SW']}
      documentHrefBase="/dashboard/office/dean"
    />
  );
}
