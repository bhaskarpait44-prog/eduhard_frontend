import React from 'react';
import { Page, Text, View, Image, Document, StyleSheet } from '@react-pdf/renderer';
import SchoolPdfHeader from './components/SchoolPdfHeader';
import PdfFooter from './components/PdfFooter';
import { resolvePdfMediaSource } from '@/utils/pdfMedia';

const BRAND = '#4F46E5';
const BRAND_DARK = '#1E1B4B';
const BRAND_SOFT = '#EEF2FF';
const DARK = '#111827';
const MUTED = '#6B7280';
const BORDER = '#E2E8F0';
const LIGHT = '#F8FAFC';
const WHITE = '#FFFFFF';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateSafe(dateStr) {
  if (!dateStr) return 'N/A';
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

function titleCase(value) {
  if (!value) return 'N/A';
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatLocationLine(city, state, pincode) {
  const place = [city, state].filter(Boolean).join(', ');
  if (place && pincode) return `${place} - ${pincode}`;
  return place || pincode || '';
}

function getInitials(firstName, lastName) {
  const a = (firstName || '').trim().charAt(0).toUpperCase();
  const b = (lastName || '').trim().charAt(0).toUpperCase();
  return `${a}${b}` || 'ST';
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 46,
    paddingHorizontal: 30,
    backgroundColor: WHITE,
    fontFamily: 'Helvetica',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LIGHT,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderLeftWidth: 3.5,
    borderLeftColor: BRAND,
    borderRadius: 6,
    padding: 10,
    marginTop: 4,
    marginBottom: 8,
    gap: 12,
  },
  heroLeft: {
    flex: 1,
    gap: 5,
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroName: {
    fontSize: 13.5,
    fontFamily: 'Helvetica-Bold',
    color: BRAND_DARK,
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    borderWidth: 0.6,
    borderColor: '#86EFAC',
  },
  statusBadgeInactive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusText: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#15803D',
    textTransform: 'uppercase',
  },
  statusTextInactive: {
    color: '#DC2626',
  },
  heroChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    backgroundColor: WHITE,
    borderWidth: 0.6,
    borderColor: BORDER,
    borderRadius: 4,
    paddingVertical: 3,
    paddingHorizontal: 7,
  },
  chipLabel: {
    fontSize: 6,
    fontFamily: 'Helvetica-Bold',
    color: MUTED,
    textTransform: 'uppercase',
  },
  chipValue: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: DARK,
    marginTop: 1,
  },
  photoBox: {
    width: 62,
    height: 74,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: BRAND_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  photoInitials: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
  },
  photoCaption: {
    fontSize: 5.5,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
    marginTop: 2,
  },
  section: {
    marginTop: 10,
    marginBottom: 4,
  },
  sectionHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND_SOFT,
    borderLeftWidth: 3,
    borderLeftColor: BRAND,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: BRAND_DARK,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
    columnGap: 12,
  },
  gridItem: {
    width: '31.5%',
  },
  gridItemWide: {
    width: '100%',
  },
  label: {
    fontSize: 6.8,
    color: MUTED,
    textTransform: 'uppercase',
    fontFamily: 'Helvetica-Bold',
    marginBottom: 1.5,
  },
  value: {
    fontSize: 8.5,
    color: DARK,
  },
  valueBold: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: DARK,
  },
  addressBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  addressCol: {
    flex: 1,
    backgroundColor: LIGHT,
    borderRadius: 5,
    padding: 8,
    borderWidth: 0.6,
    borderColor: BORDER,
  },
  addressTitle: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  table: {
    marginTop: 4,
    borderWidth: 0.6,
    borderColor: BORDER,
    borderRadius: 4,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: BRAND_DARK,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  tableHeaderCell: {
    color: WHITE,
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    minHeight: 19,
    alignItems: 'center',
    paddingVertical: 3.5,
    paddingHorizontal: 6,
  },
  tableRowAlt: {
    backgroundColor: LIGHT,
  },
  tableCell: {
    fontSize: 7.8,
    color: DARK,
  },
  colParticular: { flex: 1.05, paddingRight: 4 },
  colParent: { flex: 1.45, paddingRight: 4 },
  colAcadSchool: { flex: 2.2, paddingRight: 4 },
  colAcadClass: { flex: 0.9, paddingRight: 4 },
  colAcadYear: { flex: 0.7, paddingRight: 4 },
  colAcadGrade: { flex: 1.0 },
});

const Field = ({ label, value, bold = false, wide = false }) => (
  <View style={wide ? styles.gridItemWide : styles.gridItem}>
    <Text style={styles.label}>{label}</Text>
    <Text style={bold ? styles.valueBold : styles.value}>{value || 'N/A'}</Text>
  </View>
);

export const StudentProfilePDF = ({ student = {}, school = {} }) => {
  const enrollment = student?.current_enrollment || {};
  const fullName = `${student.first_name || ''} ${student.last_name || ''}`.trim() || 'Student';
  const classText = enrollment.class
    ? `${enrollment.class}${enrollment.section ? ` - ${enrollment.section}` : ''}`
    : 'N/A';
  const photoSrc = resolvePdfMediaSource(student.photo_path);
  const isInactiveStatus = student.status && student.status !== 'active';

  const currentLocLine = formatLocationLine(student.city, student.state, student.pincode);
  const permLocLine = formatLocationLine(student.perm_city, student.perm_state, student.perm_pincode);

  const parentRows = [
    ['Name', student.mother_name, student.father_name, student.guardian_name],
    ['Phone No.', student.mother_phone, student.father_phone, student.guardian_phone],
    ['Email', student.mother_email, student.parent_email, student.guardian_email],
    ['Aadhaar No.', student.mother_aadhar, student.father_aadhar, student.guardian_aadhar],
    ['Occupation', student.mother_occupation, student.father_occupation, student.guardian_occupation],
    ['Qualification', student.mother_qualification, student.father_qualification, student.guardian_qualification],
    ['Annual Income', student.mother_annual_income, student.father_annual_income, null],
  ];

  const academicRecords = Array.isArray(student.previous_academic_records)
    ? student.previous_academic_records
    : [];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <SchoolPdfHeader
          school={school}
          title="Student Profile Report"
          subtitle={`Session: ${enrollment.session || 'Current'}  ·  ${student.admission_no || 'N/A'}`}
        />

        {/* Hero Summary Banner with Photo */}
        <View style={styles.heroCard} wrap={false}>
          <View style={styles.heroLeft}>
            <View style={styles.heroNameRow}>
              <Text style={styles.heroName}>{fullName.toUpperCase()}</Text>
              <View style={[styles.statusBadge, isInactiveStatus && styles.statusBadgeInactive]}>
                <Text style={[styles.statusText, isInactiveStatus && styles.statusTextInactive]}>
                  {titleCase(student.status || 'active')}
                </Text>
              </View>
            </View>

            <View style={styles.heroChipsRow}>
              <View style={styles.chip}>
                <Text style={styles.chipLabel}>Admission No</Text>
                <Text style={styles.chipValue}>{student.admission_no || 'N/A'}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipLabel}>Class & Section</Text>
                <Text style={styles.chipValue}>{classText}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipLabel}>Roll No</Text>
                <Text style={styles.chipValue}>{enrollment.roll_number || 'N/A'}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipLabel}>Blood Group</Text>
                <Text style={styles.chipValue}>{student.blood_group || 'N/A'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.photoBox}>
            {photoSrc ? (
              <Image src={photoSrc} style={styles.photoImg} />
            ) : (
              <>
                <Text style={styles.photoInitials}>{getInitials(student.first_name, student.last_name)}</Text>
                <Text style={styles.photoCaption}>NO PHOTO</Text>
              </>
            )}
          </View>
        </View>

        {/* 01. Identity & Basic Info */}
        <View style={styles.section} wrap={false}>
          <View style={styles.sectionHeaderBar}>
            <Text style={styles.sectionTitle}>01. Identity & Personal Details</Text>
          </View>
          <View style={styles.grid}>
            <Field label="Full Name" value={fullName.toUpperCase()} bold />
            <Field label="Gender" value={titleCase(student.gender)} />
            <Field label="Date of Birth" value={formatDateSafe(student.date_of_birth)} />
            <Field label="Aadhaar Card No." value={student.aadhar_no} />
            <Field label="Nationality" value={student.nationality || 'Indian'} />
            <Field label="Religion" value={student.religion} />
            <Field label="Caste / Category" value={student.caste} />
            <Field label="Mother Tongue" value={student.mother_tongue} />
            <Field label="PEN No." value={student.pen_no} />
            <Field label="APAAR ID" value={student.apaar_id} />
            <Field label="Blood Group" value={student.blood_group} />
            <Field label="Account Status" value={student.is_active === false ? 'Suspended' : 'Active'} />
            {student.identification_marks ? (
              <Field label="Identification Marks" value={student.identification_marks} wide />
            ) : null}
          </View>
        </View>

        {/* 02. Current Enrollment */}
        <View style={styles.section} wrap={false}>
          <View style={styles.sectionHeaderBar}>
            <Text style={styles.sectionTitle}>02. Enrollment & Logistics</Text>
          </View>
          <View style={styles.grid}>
            <Field label="Class & Section" value={classText} bold />
            <Field label="Roll Number" value={enrollment.roll_number} />
            <Field label="Stream" value={titleCase(enrollment.stream)} />
            <Field label="Medium" value={student.medium} />
            <Field label="Joining Type" value={titleCase(enrollment.joining_type)} />
            <Field label="Joined Date" value={formatDateSafe(enrollment.joined_date)} />
            <Field label="Hostel Required" value={student.is_hostel ? 'Yes' : 'No'} />
            <Field label="Distance from School" value={student.distance_km ? `${student.distance_km} km` : 'N/A'} />
            <Field label="Prev. Year Attendance" value={student.prev_attendance_days ? `${student.prev_attendance_days} days` : 'N/A'} />
          </View>
        </View>

        {/* 03. Contact & Address */}
        <View style={styles.section} wrap={false}>
          <View style={styles.sectionHeaderBar}>
            <Text style={styles.sectionTitle}>03. Contact & Address Details</Text>
          </View>
          <View style={styles.grid}>
            <Field label="Student Phone" value={student.phone} />
            <Field label="Student Email" value={student.email} />
            <Field label="Emergency Contact" value={student.emergency_contact || student.father_phone} />
          </View>
          <View style={styles.addressBox}>
            <View style={styles.addressCol}>
              <Text style={styles.addressTitle}>Current Address</Text>
              <Text style={styles.value}>{student.address || 'Not provided'}</Text>
              {(student.police_station || student.post_office) ? (
                <Text style={[styles.value, { marginTop: 2, fontSize: 7.5, color: MUTED }]}>
                  {[
                    student.police_station ? `P.S: ${student.police_station}` : null,
                    student.post_office ? `P.O: ${student.post_office}` : null,
                  ].filter(Boolean).join('  ·  ')}
                </Text>
              ) : null}
              {currentLocLine ? (
                <Text style={[styles.value, { fontSize: 7.5, color: MUTED }]}>{currentLocLine}</Text>
              ) : null}
            </View>
            <View style={styles.addressCol}>
              <Text style={styles.addressTitle}>Permanent Address</Text>
              {student.is_permanent_same ? (
                <Text style={[styles.value, { color: MUTED, fontSize: 8, fontStyle: 'italic', marginTop: 4 }]}>
                  Same as Current Address
                </Text>
              ) : (
                <>
                  <Text style={styles.value}>{student.perm_address || 'Not provided'}</Text>
                  {(student.perm_police_station || student.perm_post_office) ? (
                    <Text style={[styles.value, { marginTop: 2, fontSize: 7.5, color: MUTED }]}>
                      {[
                        student.perm_police_station ? `P.S: ${student.perm_police_station}` : null,
                        student.perm_post_office ? `P.O: ${student.perm_post_office}` : null,
                      ].filter(Boolean).join('  ·  ')}
                    </Text>
                  ) : null}
                  {permLocLine ? (
                    <Text style={[styles.value, { fontSize: 7.5, color: MUTED }]}>{permLocLine}</Text>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </View>

        {/* 04. Parents' / Guardian's Profile */}
        <View style={styles.section} wrap={false}>
          <View style={styles.sectionHeaderBar}>
            <Text style={styles.sectionTitle}>04. Parents&apos; / Guardian&apos;s Profile</Text>
          </View>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <View style={styles.colParticular}><Text style={styles.tableHeaderCell}>Particular</Text></View>
              <View style={styles.colParent}><Text style={styles.tableHeaderCell}>Mother</Text></View>
              <View style={styles.colParent}><Text style={styles.tableHeaderCell}>Father</Text></View>
              <View style={styles.colParent}><Text style={styles.tableHeaderCell}>Guardian</Text></View>
            </View>
            {parentRows.map(([particular, mother, father, guardian], idx) => (
              <View
                key={particular}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                  idx === parentRows.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <View style={styles.colParticular}>
                  <Text style={[styles.tableCell, { fontFamily: 'Helvetica-Bold', color: BRAND_DARK }]}>{particular}</Text>
                </View>
                <View style={styles.colParent}><Text style={styles.tableCell}>{mother || 'N/A'}</Text></View>
                <View style={styles.colParent}><Text style={styles.tableCell}>{father || 'N/A'}</Text></View>
                <View style={styles.colParent}><Text style={styles.tableCell}>{guardian || 'N/A'}</Text></View>
              </View>
            ))}
          </View>
        </View>

        {/* 05. Previous Academic Records (if any) */}
        {academicRecords.length > 0 && (
          <View style={styles.section} wrap={false}>
            <View style={styles.sectionHeaderBar}>
              <Text style={styles.sectionTitle}>05. Previous Academic Records</Text>
            </View>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <View style={styles.colAcadSchool}><Text style={styles.tableHeaderCell}>School &amp; Location</Text></View>
                <View style={styles.colAcadClass}><Text style={styles.tableHeaderCell}>Class</Text></View>
                <View style={styles.colAcadYear}><Text style={styles.tableHeaderCell}>Year</Text></View>
                <View style={styles.colAcadGrade}><Text style={styles.tableHeaderCell}>Result / Grade</Text></View>
              </View>
              {academicRecords.map((rec, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.tableRow,
                    idx % 2 === 1 && styles.tableRowAlt,
                    idx === academicRecords.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.colAcadSchool}>
                    <Text style={styles.tableCell}>{[rec.school_name, rec.location].filter(Boolean).join(', ') || 'N/A'}</Text>
                  </View>
                  <View style={styles.colAcadClass}><Text style={styles.tableCell}>{rec.class_name || 'N/A'}</Text></View>
                  <View style={styles.colAcadYear}><Text style={styles.tableCell}>{rec.year_of_study || 'N/A'}</Text></View>
                  <View style={styles.colAcadGrade}><Text style={styles.tableCell}>{rec.percentage_grade || 'N/A'}</Text></View>
                </View>
              ))}
            </View>
          </View>
        )}

        <PdfFooter brandText={`${school?.name || 'EduCore'}  ·  Student Profile Report`} />
      </Page>
    </Document>
  );
};
