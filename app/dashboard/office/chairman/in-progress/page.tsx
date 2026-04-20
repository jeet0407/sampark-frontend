import OfficeInProgressPage from '../../components/OfficeInProgressPage';

export default function ChairmanInProgress() {
  return (
    <OfficeInProgressPage
      allowedRoles={['CHAIRMAN_F_SW']}
      documentHrefBase="/dashboard/office/chairman"
    />
  );
}
