import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import IDCardTemplate from './IDCardTemplate';

const CARDS_PER_PAGE = 8; // 2 columns x 4 rows per A4 sheet

const styles = StyleSheet.create({
  page: {
    paddingTop: 22,
    paddingBottom: 22,
    paddingHorizontal: 26,
    fontFamily: 'Helvetica',
    backgroundColor: '#FFFFFF',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 6,
    borderBottomWidth: 0.75,
    borderBottomStyle: 'solid',
    borderBottomColor: '#E2E8F0',
  },
  sheetTitle: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#1E1B4B',
  },
  sheetMeta: {
    fontSize: 7.5,
    color: '#64748B',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  cardSlot: {
    padding: 2,
    borderWidth: 0.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 10,
  },
});

function chunkArray(items, size) {
  const pages = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

const BulkStudentIDCardsPDF = ({ students = [] }) => {
  const pages = chunkArray(students, CARDS_PER_PAGE);
  const first = students[0] || {};
  const streamSuffix = first.class_stream && first.class_stream !== 'regular'
    ? ` (${first.class_stream.charAt(0).toUpperCase()}${first.class_stream.slice(1)})`
    : '';
  const classLabel = first.class_name ? `${first.class_name}${streamSuffix}` : 'Students';

  return (
    <Document>
      {pages.map((pageStudents, pageIdx) => (
        <Page key={pageIdx} size="A4" style={styles.page}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {first.school_name || 'School'} — Student ID Cards ({classLabel})
            </Text>
            <Text style={styles.sheetMeta}>
              {students.length} Student{students.length === 1 ? '' : 's'} • Sheet {pageIdx + 1} of {pages.length}
            </Text>
          </View>

          <View style={styles.grid}>
            {pageStudents.map((student, idx) => (
              <View key={student.id || `${pageIdx}-${idx}`} style={styles.cardSlot} wrap={false}>
                <IDCardTemplate student={student} />
              </View>
            ))}
          </View>
        </Page>
      ))}
    </Document>
  );
};

export default BulkStudentIDCardsPDF;
