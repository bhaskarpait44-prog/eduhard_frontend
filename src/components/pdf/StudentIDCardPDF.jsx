import { Page, Document, StyleSheet } from '@react-pdf/renderer';
import IDCardTemplate from './IDCardTemplate';

const styles = StyleSheet.create({
  page: {
    padding: 0,
    fontFamily: 'Helvetica',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const StudentIDCardPDF = ({ data }) => (
  <Document>
    <Page size={[243, 153]} style={styles.page}>
      <IDCardTemplate student={data} />
    </Page>
  </Document>
);

export default StudentIDCardPDF;
