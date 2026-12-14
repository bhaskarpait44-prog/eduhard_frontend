import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import SchoolPdfHeader from './components/SchoolPdfHeader';
import PdfFooter from './components/PdfFooter';

const BRAND = '#4F46E5';
const DARK = '#111827';
const MUTED = '#6B7280';
const BORDER = '#E5E7EB';
const LIGHT = '#F9FAFB';
const WHITE = '#FFFFFF';
const BADGE_GREEN_BG = '#DCFCE7';
const BADGE_GREEN_FG = '#15803D';
const BADGE_GREY_BG = '#F3F4F6';
const BADGE_GREY_FG = '#6B7280';

const AVATAR_COLORS = ['#4F46E5', '#0891B2', '#059669', '#D97706', '#DC2626', '#7C3AED'];
const getAvatarColor = (name = '') => {
  const hash = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

const styles = StyleSheet.create({
  page: {
    padding: 30,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
  },
  statsBar: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 15,
    marginBottom: 15,
  },
  statPill: {
    flex: 1,
    backgroundColor: LIGHT,
    borderRadius: 4,
    padding: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: BRAND,
    fontFamily: 'Helvetica-Bold',
  },
  statLabel: {
    fontSize: 8,
    color: MUTED,
    marginTop: 2,
  },
  table: {
    display: 'table',
    width: '100%',
    marginTop: 10,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: BRAND,
    minHeight: 24,
    alignItems: 'center',
    paddingHorizontal: 6,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  tableHeaderCell: {
    color: WHITE,
    fontSize: 7.5,
    fontWeight: 'bold',
    fontFamily: 'Helvetica-Bold',
    paddingRight: 4,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    minHeight: 30,
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  tableRowEven: {
    backgroundColor: WHITE,
  },
  tableRowOdd: {
    backgroundColor: LIGHT,
  },
  tableCell: {
    fontSize: 8,
    color: DARK,
    paddingRight: 4,
  },
  subCell: {
    fontSize: 6.8,
    color: MUTED,
    marginTop: 1.5,
  },
  avatarContainer: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: WHITE,
    fontSize: 7.5,
    fontWeight: 'bold',
    fontFamily: 'Helvetica-Bold',
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
    fontSize: 7,
    fontWeight: 'bold',
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
  },
  emptyState: {
    textAlign: 'center',
    fontSize: 10,
    color: MUTED,
    marginTop: 50,
  },
  // Balanced Landscape Column Widths (sum ~742pt <= 781pt printable)
  colNo: { width: '24pt', textAlign: 'center' },
  colAvatar: { width: '28pt', alignItems: 'center' },
  colName: { width: '165pt', paddingRight: 6 },
  colEmpId: { width: '74pt', paddingRight: 4 },
  colDept: { width: '130pt', paddingRight: 6 },
  colQual: { width: '132pt', paddingRight: 6 },
  colPhone: { width: '76pt', paddingRight: 4 },
  colJoined: { width: '65pt', paddingRight: 4 },
  colStatus: { width: '58pt', alignItems: 'center' },
});

const formatJoined = (val) => {
  if (!val) return '—';
  const iso = String(val).slice(0, 10);
  const d = new Date(`${iso}T00:00:00Z`);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export const TeacherListPDF = ({ teachers = [], school, session, filterSummary = '' }) => {
  const activeCount = teachers.filter(t => t.is_active).length;
  const inactiveCount = teachers.length - activeCount;
  const deptCount = new Set(teachers.map(t => t.department).filter(Boolean)).size;
  const subtitleParts = [
    `Session: ${session?.name || 'N/A'}`,
    `Total: ${teachers.length} teachers`,
    filterSummary || null,
  ].filter(Boolean);

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <SchoolPdfHeader 
          school={school} 
          title="Teacher Directory" 
          subtitle={subtitleParts.join('  ·  ')} 
        />

        <View style={styles.statsBar}>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{teachers.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{activeCount}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{deptCount}</Text>
            <Text style={styles.statLabel}>Departments</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{inactiveCount}</Text>
            <Text style={styles.statLabel}>Inactive</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableHeaderCell, styles.colNo]}>#</Text>
            <Text style={[styles.tableHeaderCell, styles.colAvatar]}> </Text>
            <Text style={[styles.tableHeaderCell, styles.colName]}>Teacher & Email</Text>
            <Text style={[styles.tableHeaderCell, styles.colEmpId]}>Emp. ID</Text>
            <Text style={[styles.tableHeaderCell, styles.colDept]}>Department & Role</Text>
            <Text style={[styles.tableHeaderCell, styles.colQual]}>Qualification</Text>
            <Text style={[styles.tableHeaderCell, styles.colPhone]}>Phone</Text>
            <Text style={[styles.tableHeaderCell, styles.colJoined]}>Joined</Text>
            <Text style={[styles.tableHeaderCell, styles.colStatus]}>Status</Text>
          </View>

          {teachers.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 1, textAlign: 'center', marginTop: 20 }]}>No teachers found.</Text>
            </View>
          ) : (
            teachers.map((teacher, index) => {
              const initials = (teacher.name || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
              const expText = teacher.years_of_experience != null && teacher.years_of_experience !== ''
                ? `${Number(teacher.years_of_experience)} yrs experience`
                : null;
              return (
                <View key={teacher.uid || teacher.id || index} style={[styles.tableRow, index % 2 === 1 ? styles.tableRowOdd : styles.tableRowEven]} wrap={false}>
                  <Text style={[styles.tableCell, styles.colNo]}>{index + 1}</Text>
                  <View style={styles.colAvatar}>
                    <View style={[styles.avatarContainer, { backgroundColor: getAvatarColor(teacher.name) }]}>
                      <Text style={styles.avatarText}>{initials}</Text>
                    </View>
                  </View>
                  <View style={styles.colName}>
                    <Text style={[styles.tableCell, { fontFamily: 'Helvetica-Bold' }]}>{teacher.name || '—'}</Text>
                    <Text style={styles.subCell}>{teacher.email || '—'}</Text>
                  </View>
                  <Text style={[styles.tableCell, styles.colEmpId]}>{teacher.employee_id || '—'}</Text>
                  <View style={styles.colDept}>
                    <Text style={styles.tableCell}>{teacher.department || '—'}</Text>
                    <Text style={styles.subCell}>{teacher.designation || '—'}</Text>
                  </View>
                  <View style={styles.colQual}>
                    <Text style={styles.tableCell}>{teacher.highest_qualification || '—'}</Text>
                    {expText && <Text style={styles.subCell}>{expText}</Text>}
                  </View>
                  <Text style={[styles.tableCell, styles.colPhone]}>{teacher.phone || '—'}</Text>
                  <Text style={[styles.tableCell, styles.colJoined]}>{formatJoined(teacher.joining_date)}</Text>
                  <View style={styles.colStatus}>
                    <Text style={[
                      styles.statusBadge,
                      teacher.is_active
                        ? { backgroundColor: BADGE_GREEN_BG, color: BADGE_GREEN_FG }
                        : { backgroundColor: BADGE_GREY_BG, color: BADGE_GREY_FG }
                    ]}>
                      {teacher.is_active ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
};
