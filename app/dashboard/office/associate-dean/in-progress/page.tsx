import OfficeInProgressPage from '../../components/OfficeInProgressPage';

export default function AssociateDeanInProgress() {
  return (
    <OfficeInProgressPage
      allowedRoles={['ASSOCIATE_DEAN_SW']}
      documentHrefBase="/dashboard/office/associate-dean"
    />
  );
}
