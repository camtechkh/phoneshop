import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let user = null;
  let err = '';
  try {
    user = await currentUser();
  } catch (e: any) {
    err = String(e?.message || e);
  }
  if (err) {
    return (
      <div className="mx-auto mt-16 max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center shadow">
        <div className="text-4xl">⚠</div>
        <h1 className="mb-2 text-lg font-bold text-rose-700">មិនអាចភ្ជាប់ Database បានទេ</h1>
        <p className="mb-3 text-sm text-slate-600">សូមពិនិត្យ Environment Variable <b>DATABASE_URL</b> (Neon) នៅ Vercel ហើយ Redeploy។</p>
        <pre className="overflow-x-auto rounded bg-slate-100 p-2 text-left text-xs text-slate-700">{err}</pre>
      </div>
    );
  }
  if (!user) redirect('/login');
  return <Shell user={user}>{children}</Shell>;
}
