import { redirect } from 'next/navigation';

/** Retired landing page; keep old links working. */
export default function OverviewPage() {
  redirect('/households');
}
