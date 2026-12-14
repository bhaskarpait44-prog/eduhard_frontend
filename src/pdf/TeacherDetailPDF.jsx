import React from 'react';
import { Page, Text, View, Image, Document, StyleSheet } from '@react-pdf/renderer';
import SchoolPdfHeader from './components/SchoolPdfHeader';
import PdfFooter from './components/PdfFooter';
import { resolvePdfMediaSource } from '@/utils/pdfMedia';

const BRAND = '#4F46E5';
const BRAND_DARK = '#1E1B4B';
const BRAND_SOFT = '#EEF2FF';
const DARK = '#111827';
const SLATE = '#334155';
const MUTED = '#64748B';
const BORDER = '#E2E8F0';
const LIGHT = '#F8FAFC';
const WHITE = '#FFFFFF';

const BADGE_GREEN_BG = '#DCFCE7';
const BADGE_GREEN_FG = '#15803D';
const BADGE_GREEN_BD = '#86EFAC';
const BADGE_RED_BG = '#FEF2F2';
const BADGE_RED_FG = '#DC2626';
const BADGE_RED_BD = '#FECACA';
const BADGE_AMBER_BG = '#FEF3C7';
const BADGE_AMBER_FG = '#B45309';
const BADGE_BLUE_BG = '#EFF6FF';
const BADGE_BLUE_FG = '#1D4ED8';
const BADGE_GREY_BG = '#F1F5F9';
const BADGE_GREY_FG = '#475569';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmt(dateStr) {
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
  const dt = new Date(dateStr);
  return isNaN(dt.getTime())
    ? String(dateStr)
    : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtTime(timeStr) {
  if (!timeStr) return '';
  const parts = String(timeStr).split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1] || '0', 10);
  if (isNaN(h) || isNaN(m)) return String(timeStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function titleCase(val) {
  if (!val) return '—';
  return String(val)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 48,
    paddingHorizontal: 30,
    backgroundColor: WHITE,
    fontFamily: 'Helvetica',
  },
  // ── Hero Card ──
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
    padding: 11,
    marginTop: 2,
    marginBottom: 10,
    gap: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    objectFit: 'cover',
  },
  avatarText: {
    color: WHITE,
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
  },
  heroInfo: {
    flex: 1,
    gap: 4,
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
    borderWidth: 0.6,
  },
  statusText: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  heroSubtitle: {
    fontSize: 8.5,
    color: SLATE,
    fontFamily: 'Helvetica',
  },
  heroChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  chip: {
    backgroundColor: WHITE,
    borderWidth: 0.6,
    borderColor: BORDER,
    borderRadius: 4,
    paddingVertical: 2.5,
    paddingHorizontal: 6,
  },
  chipText: {
    fontSize: 7,
    color: SLATE,
    fontFamily: 'Helvetica-Bold',
  },
  // ── Framed Two Column Info Cards ──
  twoCol: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  card: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: BORDER,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: WHITE,
  },
  cardHeader: {
    backgroundColor: BRAND_SOFT,
    borderBottomWidth: 0.75,
    borderBottomColor: '#C7D2FE',
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  cardHeaderText: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: BRAND_DARK,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 4.5,
    paddingHorizontal: 8,
    borderBottomWidth: 0.4,
    borderBottomColor: '#F1F5F9',
    gap: 6,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 7.5,
    color: MUTED,
    width: '38%',
  },
  infoValue: {
    fontSize: 7.8,
    color: DARK,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'right',
    width: '62%',
    lineHeight: 1.3,
  },
  // ── Section Bar ──
  sectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 6,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: BRAND,
  },
  sectionTitle: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: BRAND_DARK,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionMeta: {
    fontSize: 7.2,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
  },
  // ── Tables ──
  tableBox: {
    borderWidth: 0.75,
    borderColor: BORDER,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: BRAND,
    paddingVertical: 5.5,
    paddingHorizontal: 7,
    alignItems: 'center',
  },
  tableHeaderCell: {
    color: WHITE,
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    paddingVertical: 5,
    paddingHorizontal: 7,
    alignItems: 'center',
    backgroundColor: WHITE,
  },
  tableRowAlt: {
    backgroundColor: LIGHT,
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  tableCell: {
    fontSize: 7.8,
    color: DARK,
    paddingRight: 4,
  },
  pillBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
  },
  emptyBox: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    textAlign: 'center',
    fontSize: 8,
    color: MUTED,
    fontStyle: 'italic',
  },
  // ── Timetable ──
  ttBox: {
    borderWidth: 0.75,
    borderColor: BORDER,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  ttRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  ttDayCell: {
    width: 48,
    backgroundColor: BRAND_DARK,
    color: WHITE,
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    paddingVertical: 6,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ttSlotCell: {
    flex: 1,
    padding: 5,
    backgroundColor: WHITE,
    borderRightWidth: 0.5,
    borderRightColor: BORDER,
  },
  ttSlotAlt: {
    backgroundColor: LIGHT,
  },
  ttSubject: {
    fontSize: 7.2,
    fontFamily: 'Helvetica-Bold',
    color: DARK,
  },
  ttMeta: {
    fontSize: 6.4,
    color: MUTED,
    marginTop: 1.5,
  },
  // ── Leave KPI Bar ──
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  kpiPill: {
    flex: 1,
    paddingVertical: 5.5,
    paddingHorizontal: 6,
    borderRadius: 5,
    borderWidth: 0.6,
    alignItems: 'center',
  },
  kpiValue: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
  },
  kpiLabel: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    marginTop: 1.5,
    textTransform: 'uppercase',
  },
  // ── Permissions Chips ──
  permBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 8,
    borderWidth: 0.75,
    borderColor: BORDER,
    borderRadius: 5,
    backgroundColor: LIGHT,
    marginBottom: 8,
  },
  permChip: {
    backgroundColor: WHITE,
    borderWidth: 0.6,
    borderColor: '#C7D2FE',
    borderRadius: 4,
    paddingVertical: 2.5,
    paddingHorizontal: 6,
  },
  permText: {
    fontSize: 6.8,
    color: BRAND_DARK,
    fontFamily: 'Helvetica-Bold',
  },
  // ── Signature ──
  signatureWrap: {
    marginTop: 22,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: BORDER,
  },
  signatureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  signatureLine: {
    width: 155,
    borderTopWidth: 0.9,
    borderTopColor: SLATE,
    paddingTop: 4,
  },
  signatureLabel: {
    fontSize: 7.5,
    color: MUTED,
    textAlign: 'center',
    fontFamily: 'Helvetica-Bold',
  },
});

const SectionHeading = ({ title, meta }) => (
  <View style={styles.sectionBar} minPresenceAhead={45}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {meta ? <Text style={styles.sectionMeta}>{meta}</Text> : null}
  </View>
);

const InfoPair = ({ label, value, alt = false, isLast = false }) => (
  <View style={[styles.infoRow, alt && { backgroundColor: LIGHT }, isLast && styles.infoRowLast]}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

export const TeacherDetailPDF = ({ teacher = {}, school, assignments = [], timetable = [], leaves = [] }) => {
  const initials = teacher.name
    ?.split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'TR';

  const photoSrc = resolvePdfMediaSource(teacher.profile_photo);
  const activeAssignments = assignments.filter((a) => a.is_active !== false);

  const leaveSummary = {
    total: leaves.length,
    approved: leaves.filter((l) => l.status === 'approved').length,
    pending: leaves.filter((l) => l.status === 'pending').length,
    rejected: leaves.filter((l) => l.status === 'rejected' || l.status === 'cancelled').length,
  };

  const daysOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const activeDays = daysOrder.filter((day) => timetable.some((t) => t.day_of_week === day && t.is_active !== false));
  const maxPeriods = timetable.length > 0 ? Math.max(...timetable.map((t) => Number(t.period_number) || 0)) : 0;

  const permLabels = (teacher.permissions?.length
    ? teacher.permissions.map((p) => p.display_name || p.name)
    : (teacher.permission_names || []).map((n) => titleCase(n.replace('.', ' ')))
  );

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <SchoolPdfHeader
          school={school}
          title="Teacher Profile Report"
          subtitle={`Generated: ${fmt(new Date().toISOString())}`}
        />

        {/* ── Hero Banner ── */}
        <View style={styles.heroCard} wrap={false}>
          <View style={styles.avatar}>
            {photoSrc ? (
              <Image src={photoSrc} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </View>

          <View style={styles.heroInfo}>
            <View style={styles.heroNameRow}>
              <Text style={styles.heroName}>{teacher.name || 'Teacher'}</Text>
              <View
                style={[
                  styles.statusBadge,
                  teacher.is_active
                    ? { backgroundColor: BADGE_GREEN_BG, borderColor: BADGE_GREEN_BD }
                    : { backgroundColor: BADGE_RED_BG, borderColor: BADGE_RED_BD },
                ]}
              >
                <Text style={[styles.statusText, { color: teacher.is_active ? BADGE_GREEN_FG : BADGE_RED_FG }]}>
                  {teacher.is_active ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>

            <Text style={styles.heroSubtitle}>
              {[teacher.designation, teacher.department].filter(Boolean).join('  ·  ') || 'Faculty Member'}
            </Text>

            <View style={styles.heroChipsRow}>
              <View style={styles.chip}>
                <Text style={styles.chipText}>Emp ID: {teacher.employee_id || '—'}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>Joined: {fmt(teacher.joining_date)}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  Exp: {teacher.years_of_experience != null && teacher.years_of_experience !== '' ? `${Number(teacher.years_of_experience)} yrs` : '—'}
                </Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>Assignments: {activeAssignments.length}</Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>Permissions: {permLabels.length}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Two Column Details Cards ── */}
        <View style={styles.twoCol} wrap={false}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderText}>Personal & Contact Details</Text>
            </View>
            <InfoPair label="Email" value={teacher.email} />
            <InfoPair label="Phone" value={teacher.phone} alt />
            <InfoPair label="Date of Birth" value={fmt(teacher.date_of_birth)} />
            <InfoPair label="Gender" value={titleCase(teacher.gender)} alt />
            <InfoPair label="Last Login" value={teacher.last_login_at ? fmt(teacher.last_login_at) : 'Never logged in'} />
            <InfoPair label="Address" value={teacher.address} alt isLast />
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderText}>Employment & Academic Background</Text>
            </View>
            <InfoPair label="Department" value={teacher.department} />
            <InfoPair label="Designation" value={teacher.designation} alt />
            <InfoPair label="Qualification" value={teacher.highest_qualification} />
            <InfoPair label="Specialization" value={teacher.specialization} alt />
            <InfoPair label="University" value={teacher.university_name} />
            <InfoPair
              label="Grad. Year / Exp"
              value={[
                teacher.graduation_year ? String(teacher.graduation_year) : null,
                teacher.years_of_experience != null && teacher.years_of_experience !== ''
                  ? `${Number(teacher.years_of_experience)} yrs`
                  : null,
              ].filter(Boolean).join(' · ') || '—'}
              alt
              isLast
            />
          </View>
        </View>

        {/* ── Current Assignments ── */}
        <SectionHeading
          title="Teaching Assignments"
          meta={`${activeAssignments.length} active of ${assignments.length}`}
        />
        <View style={styles.tableBox}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableHeaderCell, { width: '105pt' }]}>Class</Text>
            <Text style={[styles.tableHeaderCell, { width: '70pt' }]}>Section</Text>
            <Text style={[styles.tableHeaderCell, { width: '185pt' }]}>Subject / Role</Text>
            <Text style={[styles.tableHeaderCell, { width: '75pt' }]}>Code</Text>
            <Text style={[styles.tableHeaderCell, { width: '100pt', textAlign: 'center' }]}>Assignment Type</Text>
          </View>
          {assignments.length === 0 ? (
            <Text style={styles.emptyBox}>No assignments recorded for the current session.</Text>
          ) : (
            assignments.map((a, idx) => (
              <View
                key={a.id || idx}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                  idx === assignments.length - 1 && styles.tableRowLast,
                  a.is_active === false && { opacity: 0.55 },
                ]}
                wrap={false}
              >
                <Text style={[styles.tableCell, { width: '105pt', fontFamily: 'Helvetica-Bold' }]}>{a.class_name || '—'}</Text>
                <Text style={[styles.tableCell, { width: '70pt' }]}>{a.section_name || '—'}</Text>
                <Text style={[styles.tableCell, { width: '185pt' }]}>
                  {a.is_class_teacher ? 'Class Teacher Responsibility' : (a.subject_name || '—')}
                </Text>
                <Text style={[styles.tableCell, { width: '75pt', color: MUTED }]}>{a.subject_code || '—'}</Text>
                <View style={{ width: '100pt', alignItems: 'center' }}>
                  <Text
                    style={[
                      styles.pillBadge,
                      a.is_class_teacher
                        ? { backgroundColor: BADGE_AMBER_BG, color: BADGE_AMBER_FG }
                        : { backgroundColor: BADGE_BLUE_BG, color: BADGE_BLUE_FG },
                    ]}
                  >
                    {a.is_class_teacher ? 'Class Teacher' : 'Subject Teacher'}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ── Weekly Timetable ── */}
        <SectionHeading
          title="Weekly Timetable"
          meta={timetable.length > 0 ? `${timetable.filter((t) => t.is_active !== false).length} weekly slots` : null}
        />
        {activeDays.length === 0 || maxPeriods === 0 ? (
          <View style={styles.tableBox}>
            <Text style={styles.emptyBox}>No active weekly timetable slots assigned.</Text>
          </View>
        ) : (
          <View style={styles.ttBox}>
            {activeDays.map((day, dIdx) => {
              const slots = timetable
                .filter((t) => t.day_of_week === day && t.is_active !== false)
                .sort((a, b) => a.period_number - b.period_number);
              return (
                <View
                  key={day}
                  style={[styles.ttRow, dIdx === activeDays.length - 1 && { borderBottomWidth: 0 }]}
                  wrap={false}
                >
                  <View style={styles.ttDayCell}>
                    <Text>{day.slice(0, 3).toUpperCase()}</Text>
                  </View>
                  {Array.from({ length: maxPeriods }).map((_, i) => {
                    const period = i + 1;
                    const slot = slots.find((s) => Number(s.period_number) === period);
                    return (
                      <View
                        key={period}
                        style={[
                          styles.ttSlotCell,
                          dIdx % 2 === 1 && styles.ttSlotAlt,
                          period === maxPeriods && { borderRightWidth: 0 },
                        ]}
                      >
                        {slot ? (
                          <>
                            <Text style={styles.ttSubject}>{slot.subject_name || 'Subject'}</Text>
                            <Text style={styles.ttMeta}>
                              {[slot.class_name, slot.section_name].filter(Boolean).join('-')}
                              {slot.start_time ? ` · ${fmtTime(slot.start_time)}` : ''}
                            </Text>
                          </>
                        ) : (
                          <Text style={[styles.ttMeta, { textAlign: 'center', marginTop: 4 }]}>—</Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}

        {/* ── Leave Record ── */}
        <SectionHeading title="Leave Record" meta={`${leaveSummary.total} application(s)`} />
        <View style={styles.kpiRow} wrap={false}>
          <View style={[styles.kpiPill, { backgroundColor: BADGE_GREY_BG, borderColor: BORDER }]}>
            <Text style={[styles.kpiValue, { color: DARK }]}>{leaveSummary.total}</Text>
            <Text style={[styles.kpiLabel, { color: BADGE_GREY_FG }]}>Total</Text>
          </View>
          <View style={[styles.kpiPill, { backgroundColor: BADGE_GREEN_BG, borderColor: BADGE_GREEN_BD }]}>
            <Text style={[styles.kpiValue, { color: BADGE_GREEN_FG }]}>{leaveSummary.approved}</Text>
            <Text style={[styles.kpiLabel, { color: BADGE_GREEN_FG }]}>Approved</Text>
          </View>
          <View style={[styles.kpiPill, { backgroundColor: BADGE_AMBER_BG, borderColor: '#FDE68A' }]}>
            <Text style={[styles.kpiValue, { color: BADGE_AMBER_FG }]}>{leaveSummary.pending}</Text>
            <Text style={[styles.kpiLabel, { color: BADGE_AMBER_FG }]}>Pending</Text>
          </View>
          <View style={[styles.kpiPill, { backgroundColor: BADGE_RED_BG, borderColor: BADGE_RED_BD }]}>
            <Text style={[styles.kpiValue, { color: BADGE_RED_FG }]}>{leaveSummary.rejected}</Text>
            <Text style={[styles.kpiLabel, { color: BADGE_RED_FG }]}>Rejected / Cancelled</Text>
          </View>
        </View>

        <View style={styles.tableBox}>
          <View style={[styles.tableHeader, { backgroundColor: BRAND_DARK }]} fixed>
            <Text style={[styles.tableHeaderCell, { width: '74pt' }]}>Applied</Text>
            <Text style={[styles.tableHeaderCell, { width: '92pt' }]}>Type</Text>
            <Text style={[styles.tableHeaderCell, { width: '70pt' }]}>From</Text>
            <Text style={[styles.tableHeaderCell, { width: '70pt' }]}>To</Text>
            <Text style={[styles.tableHeaderCell, { width: '38pt', textAlign: 'center' }]}>Days</Text>
            <Text style={[styles.tableHeaderCell, { width: '121pt' }]}>Reason</Text>
            <Text style={[styles.tableHeaderCell, { width: '70pt', textAlign: 'center' }]}>Status</Text>
          </View>
          {leaves.length === 0 ? (
            <Text style={styles.emptyBox}>No leave applications on record.</Text>
          ) : (
            leaves.slice(0, 12).map((l, idx) => (
              <View
                key={l.id || idx}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                  idx === Math.min(leaves.length, 12) - 1 && styles.tableRowLast,
                ]}
                wrap={false}
              >
                <Text style={[styles.tableCell, { width: '74pt' }]}>{fmt(l.created_at)}</Text>
                <Text style={[styles.tableCell, { width: '92pt', fontFamily: 'Helvetica-Bold' }]}>
                  {titleCase(l.leave_type || 'leave')}
                </Text>
                <Text style={[styles.tableCell, { width: '70pt' }]}>{fmt(l.from_date)}</Text>
                <Text style={[styles.tableCell, { width: '70pt' }]}>{fmt(l.to_date)}</Text>
                <Text style={[styles.tableCell, { width: '38pt', textAlign: 'center' }]}>{l.days_count ?? '—'}</Text>
                <Text style={[styles.tableCell, { width: '121pt' }]}>{l.reason || '—'}</Text>
                <View style={{ width: '70pt', alignItems: 'center' }}>
                  <Text
                    style={[
                      styles.pillBadge,
                      l.status === 'approved'
                        ? { backgroundColor: BADGE_GREEN_BG, color: BADGE_GREEN_FG }
                        : l.status === 'pending'
                          ? { backgroundColor: BADGE_AMBER_BG, color: BADGE_AMBER_FG }
                          : { backgroundColor: BADGE_RED_BG, color: BADGE_RED_FG },
                    ]}
                  >
                    {titleCase(l.status || 'pending')}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ── Assigned Portal Permissions ── */}
        <SectionHeading title="Assigned Portal Permissions" meta={`${permLabels.length} granted`} />
        {permLabels.length === 0 ? (
          <View style={styles.tableBox}>
            <Text style={styles.emptyBox}>No portal permissions explicitly assigned.</Text>
          </View>
        ) : (
          <View style={styles.permBox} wrap={false}>
            {permLabels.map((label) => (
              <View key={label} style={styles.permChip}>
                <Text style={styles.permText}>{label}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Signature Block ── */}
        <View style={styles.signatureWrap} wrap={false}>
          <View style={styles.signatureRow}>
            <View style={styles.signatureLine}>
              <Text style={styles.signatureLabel}>Teacher Signature</Text>
            </View>
            <View style={styles.signatureLine}>
              <Text style={styles.signatureLabel}>Principal / Authorized Signatory</Text>
            </View>
          </View>
          <Text style={{ fontSize: 7.5, color: MUTED, marginTop: 14 }}>Date: _______________________</Text>
        </View>

        <PdfFooter brandText={school?.name || 'EduCore School Management'} />
      </Page>
    </Document>
  );
};
