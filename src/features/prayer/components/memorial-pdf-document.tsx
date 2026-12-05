import { Document, Font, Image, Page, Text, View } from '@react-pdf/renderer';
import { formatLunarDayMonth } from '@features/calendar/lunar-date-domain';
import { toDisplayName } from '@lib/utils';
import type { MemorialOffering } from '@features/households/household-repository';
import type { MemorialPrintPerson } from './memorial-pdf-dialog';

Font.register({ family: 'MemorialSerif', fonts: [
  { src: '/memorial/noto-serif-regular.ttf', fontWeight: 400 },
  { src: '/memorial/noto-serif-bold.ttf', fontWeight: 700 },
] });

export function MemorialPdfDocument({ person, offering }: { person: MemorialPrintPerson; offering?: MemorialOffering | null }) {
  const name = toDisplayName(person.fullName);
  const offeringLabels = { registrant: 'Người đăng ký', father: 'Cha', mother: 'Mẹ' };
  const dharmaName = person.dharmaName ? toDisplayName(person.dharmaName) : '';
  return <Document title="Phiếu Cầu siêu">
    <Page size="A4" style={{ backgroundColor: '#ffffff', fontFamily: 'MemorialSerif' }}>
      <Image src="/memorial/frame.png" style={{ position: 'absolute', height: 765.35, width: 359.2, left: 118, top: 38.3 }} />
      <View style={{ position: 'absolute', top: 225, left: 234, width: 132, height: 320, alignItems: 'center', textAlign: 'center', color: '#8f1414' }}>
        <Text style={{ fontSize: 12, fontWeight: 700, marginBottom: 28 }}>HƯƠNG LINH</Text>
        <Text style={{ fontSize: name.length > 30 ? 10 : 11.5, marginBottom: 26, width: 108 }}>{name}</Text>
        {dharmaName && <View style={{ marginBottom: 25, width: '100%', textAlign: 'center' }}>
          <Text style={{ fontSize: 10, marginBottom: 8 }}>Pháp danh</Text>
          <Text style={{ fontSize: dharmaName.length > 30 ? 10 : 13 }}>{dharmaName}</Text>
        </View>}
        {person.dateOfDeath && <View style={{ marginBottom: 25, width: '100%', textAlign: 'center' }}>
          <Text style={{ fontSize: 9, color: '#222222', marginBottom: 6 }}>Ngày mất</Text>
          <Text style={{ fontSize: 11, color: '#222222' }}>{formatLunarDayMonth(person.dateOfDeath)}</Text>
        </View>}
        {offering?.name && <View style={{ marginBottom: 14, width: 108, textAlign: 'center' }}>
          <Text style={{ fontSize: 9, color: '#222222', marginBottom: 4 }}>Người cúng ({offeringLabels[offering.relation]})</Text>
          <Text style={{ fontSize: 10 }}>{offering.name}</Text>
        </View>}
        {offering?.address && <View style={{ width: 108, textAlign: 'center' }}>
          <Text style={{ fontSize: 9, color: '#222222', marginBottom: 4 }}>Địa chỉ</Text>
          <Text style={{ fontSize: 9, color: '#222222' }}>{offering.address}</Text>
        </View>}
      </View>
    </Page>
  </Document>;
}
