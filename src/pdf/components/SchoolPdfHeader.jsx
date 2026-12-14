import React from 'react';
import { View, Text, Image, StyleSheet } from '@react-pdf/renderer';
import { resolvePdfMediaSource } from '@/utils/pdfMedia';

const BRAND = '#4F46E5';
const DARK = '#111827';
const MUTED = '#6B7280';

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: BRAND,
    borderBottomStyle: 'solid',
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 6,
    objectFit: 'contain',
  },
  logoFallback: {
    width: 44,
    height: 44,
    backgroundColor: BRAND,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFallbackText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Helvetica-Bold',
  },
  schoolInfo: {
    flex: 1,
    flexDirection: 'column',
  },
  schoolName: {
    fontSize: 13.5,
    fontWeight: 'bold',
    color: DARK,
    fontFamily: 'Helvetica-Bold',
  },
  schoolAddress: {
    fontSize: 7.8,
    color: MUTED,
    marginTop: 2,
    lineHeight: 1.35,
    fontFamily: 'Helvetica',
  },
  rightSection: {
    width: 175,
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 11.5,
    fontWeight: 'bold',
    color: BRAND,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'right',
  },
  subtitle: {
    fontSize: 8.2,
    color: DARK,
    marginTop: 2,
    fontFamily: 'Helvetica-Bold',
    textAlign: 'right',
  },
  dateLine: {
    fontSize: 7.5,
    color: MUTED,
    marginTop: 2,
    fontFamily: 'Helvetica',
    textAlign: 'right',
  },
});

const SchoolPdfHeader = ({ school, title, subtitle }) => {
  const date = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const initials = (school?.name || 'School')
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'SC';

  const logoSrc = resolvePdfMediaSource(school?.logo_url);

  return (
    <View style={styles.headerContainer}>
      <View style={styles.leftSection}>
        {logoSrc ? (
          <Image src={logoSrc} style={styles.logo} />
        ) : (
          <View style={styles.logoFallback}>
            <Text style={styles.logoFallbackText}>{initials}</Text>
          </View>
        )}
        <View style={styles.schoolInfo}>
          <Text style={styles.schoolName}>{school?.name || 'School Name'}</Text>
          <Text style={styles.schoolAddress}>
            {[
              school?.branch_name,
              school?.address,
              school?.phone,
              school?.email,
            ].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
      </View>
      <View style={styles.rightSection}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <Text style={styles.dateLine}>Generated: {date}</Text>
      </View>
    </View>
  );
};

export default SchoolPdfHeader;
