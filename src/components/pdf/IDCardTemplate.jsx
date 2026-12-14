import { Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { resolvePdfMediaSource } from '@/utils/pdfMedia';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDob(dateStr) {
  if (!dateStr) return '—';
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = match[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTHS[monthIdx]} ${year}`;
    }
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? String(dateStr) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function truncateText(value, max) {
  if (!value) return '';
  const str = String(value).trim();
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

function getInitials(firstName, lastName) {
  const a = (firstName || '').trim().charAt(0).toUpperCase();
  const b = (lastName || '').trim().charAt(0).toUpperCase();
  return `${a}${b}` || 'ST';
}

function getSchoolMonogram(schoolName) {
  if (!schoolName) return 'SC';
  const words = String(schoolName).trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function formatClassLabel({ class_name, class_stream, section_name }) {
  const stream = class_stream && class_stream !== 'regular'
    ? ` (${class_stream.charAt(0).toUpperCase()}${class_stream.slice(1)})`
    : '';
  const sec = section_name ? ` - ${section_name}` : '';
  return `${class_name || '—'}${stream}${sec}`;
}

const styles = StyleSheet.create({
  card: {
    width: '243pt',
    height: '153pt',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#C7D2FE',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    flexDirection: 'column',
  },
  topStripe: {
    height: 2.5,
    backgroundColor: '#6366F1',
  },
  header: {
    backgroundColor: '#1E1B4B',
    height: 31.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 6,
  },
  logoBox: {
    width: 21,
    height: 21,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImg: {
    width: 19,
    height: 19,
    objectFit: 'contain',
  },
  monogramBox: {
    width: 21,
    height: 21,
    borderRadius: 5,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: 'bold',
    letterSpacing: 0.4,
  },
  schoolTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  schoolName: {
    color: '#FFFFFF',
    fontSize: 8.2,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.35,
  },
  schoolSub: {
    color: '#C7D2FE',
    fontSize: 5.2,
    marginTop: 1,
  },
  badge: {
    backgroundColor: '#312E81',
    borderWidth: 0.6,
    borderStyle: 'solid',
    borderColor: '#6366F1',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
  },
  badgeText: {
    color: '#E0E7FF',
    fontSize: 5,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    paddingTop: 7,
    paddingBottom: 5,
    paddingHorizontal: 9,
    gap: 8,
  },
  leftCol: {
    width: 52,
    alignItems: 'center',
  },
  photoBox: {
    width: 50,
    height: 61,
    borderRadius: 5,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#CBD5E1',
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4338CA',
    letterSpacing: 0.8,
  },
  avatarCaption: {
    fontSize: 4.8,
    color: '#6366F1',
    marginTop: 2,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  bloodPill: {
    marginTop: 4,
    paddingVertical: 1.5,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 0.6,
    borderStyle: 'solid',
    borderColor: '#FECACA',
  },
  bloodText: {
    fontSize: 5.5,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  idTagPill: {
    marginTop: 4,
    paddingVertical: 1.5,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    borderWidth: 0.6,
    borderStyle: 'solid',
    borderColor: '#C7D2FE',
  },
  idTagText: {
    fontSize: 5.2,
    fontWeight: 'bold',
    color: '#4338CA',
  },
  rightCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  nameBlock: {
    borderBottomWidth: 0.8,
    borderBottomStyle: 'solid',
    borderBottomColor: '#E0E7FF',
    paddingBottom: 3,
    marginBottom: 3,
  },
  studentName: {
    fontSize: 9.8,
    fontWeight: 'bold',
    color: '#1E1B4B',
  },
  fieldsGroup: {
    flex: 1,
    justifyContent: 'space-evenly',
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    width: 39,
    fontSize: 6.2,
    color: '#64748B',
    fontWeight: 'bold',
  },
  smallLabel: {
    width: 22,
    fontSize: 6.2,
    color: '#64748B',
    fontWeight: 'bold',
  },
  value: {
    flex: 1,
    fontSize: 6.8,
    color: '#0F172A',
    fontWeight: 'bold',
  },
  footer: {
    height: 17,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 0.7,
    borderTopStyle: 'solid',
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionText: {
    fontSize: 6,
    fontWeight: 'bold',
    color: '#4338CA',
  },
  signatoryWrap: {
    alignItems: 'flex-end',
  },
  signatoryText: {
    fontSize: 5.5,
    color: '#475569',
    fontWeight: 'bold',
  },
});

const IDCardTemplate = ({ student }) => {
  const {
    school_name,
    branch_name,
    school_address,
    school_phone,
    logo_url,
    first_name,
    last_name,
    admission_no,
    class_name,
    class_stream,
    section_name,
    roll_number,
    date_of_birth,
    blood_group,
    father_name,
    guardian_name,
    emergency_contact,
    session_name,
    photo_url,
    principal_name,
  } = student || {};

  const fullName = truncateText(`${first_name || ''} ${last_name || ''}`.trim() || 'Student', 26);
  const schoolSubParts = [school_address || branch_name, school_phone].filter(Boolean);
  const schoolSubLine = truncateText(schoolSubParts.join(' • '), 46);
  const classDisplay = truncateText(formatClassLabel({ class_name, class_stream, section_name }), 28);
  const parentDisplay = truncateText(father_name || guardian_name || '—', 24);
  const hasBlood = blood_group && String(blood_group).toLowerCase() !== 'unknown';

  return (
    <View style={styles.card} wrap={false}>
      <View style={styles.topStripe} />

      <View style={styles.header}>
        {logo_url ? (
          <View style={styles.logoBox}>
            <Image src={resolvePdfMediaSource(logo_url)} style={styles.logoImg} />
          </View>
        ) : (
          <View style={styles.monogramBox}>
            <Text style={styles.monogramText}>{getSchoolMonogram(school_name)}</Text>
          </View>
        )}

        <View style={styles.schoolTextCol}>
          <Text style={styles.schoolName}>{truncateText(school_name || 'School', 28)}</Text>
          {schoolSubLine ? <Text style={styles.schoolSub}>{schoolSubLine}</Text> : null}
        </View>

        <View style={styles.badge}>
          <Text style={styles.badgeText}>STUDENT ID</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.leftCol}>
          <View style={styles.photoBox}>
            {photo_url ? (
              <Image src={resolvePdfMediaSource(photo_url)} style={styles.photoImg} />
            ) : (
              <>
                <Text style={styles.avatarInitials}>{getInitials(first_name, last_name)}</Text>
                <Text style={styles.avatarCaption}>STUDENT</Text>
              </>
            )}
          </View>

          {hasBlood ? (
            <View style={styles.bloodPill}>
              <Text style={styles.bloodText}>Blood: {blood_group}</Text>
            </View>
          ) : (
            <View style={styles.idTagPill}>
              <Text style={styles.idTagText}>Roll #{roll_number || '-'}</Text>
            </View>
          )}
        </View>

        <View style={styles.rightCol}>
          <View style={styles.nameBlock}>
            <Text style={styles.studentName}>{fullName}</Text>
          </View>

          <View style={styles.fieldsGroup}>
            <View style={styles.fieldRow}>
              <Text style={styles.label}>Adm No</Text>
              <Text style={styles.value}>: {admission_no || '—'}</Text>
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Class</Text>
              <Text style={styles.value}>: {classDisplay}</Text>
            </View>

            <View style={styles.splitRow}>
              <View style={{ width: 72, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.label}>Roll No</Text>
                <Text style={styles.value}>: {roll_number || '—'}</Text>
              </View>
              <View style={styles.splitHalf}>
                <Text style={styles.smallLabel}>DOB</Text>
                <Text style={styles.value}>: {formatDob(date_of_birth)}</Text>
              </View>
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Parent</Text>
              <Text style={styles.value}>: {parentDisplay}</Text>
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Contact</Text>
              <Text style={styles.value}>: {emergency_contact || '—'}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.sessionText}>
          Session: {session_name || 'Current'}
        </Text>
        <View style={styles.signatoryWrap}>
          <Text style={styles.signatoryText}>
            {principal_name ? `Principal: ${truncateText(principal_name, 18)}` : 'Authorized Signatory'}
          </Text>
        </View>
      </View>
    </View>
  );
};

export default IDCardTemplate;
