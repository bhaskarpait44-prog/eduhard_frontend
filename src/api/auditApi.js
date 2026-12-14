// src/api/auditApi.js
import api from './axios'

export const AUDIT_TABLE_LABELS = {
  users                 : 'Users & Permissions',
  students              : 'Students',
  student_profiles      : 'Student Profiles',
  classes               : 'Classes',
  sections              : 'Sections',
  subjects              : 'Subjects',
  enrollments           : 'Enrollments',
  attendance            : 'Attendance',
  staff_attendance      : 'Staff Attendance',
  exam_results          : 'Exam Marks',
  student_results       : 'Final Results',
  fee_structures        : 'Fee Structures',
  fee_invoices          : 'Fee Invoices',
  sessions              : 'Sessions',
  teachers              : 'Teachers',
  teacher_assignments   : 'Teacher Assignments',
  certificates          : 'Certificates',
  notices               : 'Notices',
  holidays              : 'Holidays',
  academic_events       : 'Academic Events',
  library_books         : 'Library Books',
  library_issues        : 'Library Issues',
  library_reservations  : 'Library Reservations',
  library_settings      : 'Library Settings',
}

export const getAuditLogs     = (params)          => api.get('/audit/logs', { params })
export const getAuditDetail   = (id)              => api.get(`/audit/log/${id}`)
export const getRecordHistory = (table, recordId) => api.get(`/audit/${table}/${recordId}`)
export const getAdminActivity = (adminId, params) => api.get(`/audit/admin/${adminId}`, { params })
export const getAdmins        = ()                => api.get('/audit/admins')
export const getAuditTables   = ()                => api.get('/audit/tables')
