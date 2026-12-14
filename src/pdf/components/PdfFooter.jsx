import React from 'react';
import { View, Text, StyleSheet } from '@react-pdf/renderer';

const MUTED = '#6B7280';
const BORDER = '#E5E7EB';

const styles = StyleSheet.create({
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 30,
    right: 30,
    borderTopWidth: 0.75,
    borderTopColor: BORDER,
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: MUTED,
    fontFamily: 'Helvetica',
  },
});

const PdfFooter = ({ brandText = 'EduCore School Management' }) => (
  <View style={styles.footer} fixed>
    <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    <Text>{brandText}</Text>
  </View>
);

export default PdfFooter;
