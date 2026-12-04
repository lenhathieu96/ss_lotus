import { PageHeader } from '@components/layout/page-header';

export default function SettingsPage() {
  return <section className="page feature-page"><PageHeader title="Cài đặt" eyebrow="Chung" /><p>Giới hạn mặc định là 150 hộ mỗi ngày và thời khóa. Quản trị viên có thể tạo ngoại lệ tại từng thời khóa sau khi Supabase được kết nối.</p></section>;
}
