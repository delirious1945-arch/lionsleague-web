import { redirect } from 'next/navigation';
import { getSessionAction } from '@/app/actions';
import { getLiveMonitorAdminDataAction } from './actions';
import LiveMonitorAdminClient from './LiveMonitorAdminClient';

export const dynamic = 'force-dynamic';

export default async function LiveMonitorAdminPage() {
  const session = await getSessionAction();
  if (!session) {
    redirect('/');
  }
  if (session.role !== 'admin') {
    redirect('/?mode=ranking');
  }

  const res = await getLiveMonitorAdminDataAction();

  return (
    <LiveMonitorAdminClient
      initialData={
        res.data ?? {
          backgrounds: [],
          settings: {},
        }
      }
      initialError={res.success ? null : res.error || 'Daten konnten nicht geladen werden.'}
    />
  );
}
