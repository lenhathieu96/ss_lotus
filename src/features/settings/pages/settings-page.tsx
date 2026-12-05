import { PageHeader } from '@components/layout/page-header';
import { SettingsAdminPanel } from '../components/settings-admin-panel';

export default function SettingsPage() {
  return <section className="page feature-page settings-page">
    <PageHeader title="Cài đặt" />
    <p>Giới hạn mặc định là 150 hộ mỗi ngày và thời khóa. Quản trị viên có thể tạo ngoại lệ tại từng thời khóa sau khi Supabase được kết nối.</p>
    <SettingsAdminPanel />
  </section>;
}
