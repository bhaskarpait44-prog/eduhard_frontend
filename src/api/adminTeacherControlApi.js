import api from './axios'

export const getTeacherControlOverview = () => api.get('/admin/teacher-control/overview')
export const getTeacherControlTeachers = () => api.get('/admin/teacher-control/teachers')
export const getTeacherControlAssignments = (params) => api.get('/admin/teacher-control/assignments', { params })
export const getTeacherControlSubjectsCatalog = () => api.get('/admin/teacher-control/assignments/subjects')
export const createTeacherControlAssignment = (data) => api.post('/admin/teacher-control/assignments', data)
export const createTeacherControlCrossClassAssignments = (data) => api.post('/admin/teacher-control/assignments/bulk-classes', data)
export const copyTeacherControlSectionAssignments = (data) => api.post('/admin/teacher-control/assignments/copy-section', data)
export const updateTeacherControlAssignment = (id, data) => api.patch(`/admin/teacher-control/assignments/${id}`, data)
export const deleteTeacherControlAssignment = (id) => api.delete(`/admin/teacher-control/assignments/${id}`)

export const getTeacherControlTimetable = (params) => api.get('/admin/teacher-control/timetable', { params })
export const getTeacherControlTimetableConfig = () => api.get('/admin/teacher-control/timetable/config')
export const updateTeacherControlTimetableConfig = (data) => api.put('/admin/teacher-control/timetable/config', data)
export const createTeacherControlTimetableSlot = (data) => api.post('/admin/teacher-control/timetable', data)
export const updateTeacherControlTimetableSlot = (id, data) => api.patch(`/admin/teacher-control/timetable/${id}`, data)
export const deleteTeacherControlTimetableSlot = (id) => api.delete(`/admin/teacher-control/timetable/${id}`)
export const swapTeacherControlTimetableSlots = (slot_a_id, slot_b_id) => api.post('/admin/teacher-control/timetable/swap', { slot_a_id, slot_b_id })
export const copyTeacherControlTimetableDay = (data) => api.post('/admin/teacher-control/timetable/copy-day', data)

export const getTeacherControlHomework = () => api.get('/admin/teacher-control/homework')
export const updateTeacherControlHomework = (id, data) => api.patch(`/admin/teacher-control/homework/${id}`, data)

export const getTeacherControlNotices = (params) => api.get('/admin/teacher-control/notices', { params })
export const createTeacherControlNotice = (data) => api.post('/admin/teacher-control/notices', data)
export const updateTeacherControlNotice = (id, data) => api.patch(`/admin/teacher-control/notices/${id}`, data)

export const getTeacherControlAttendance = () => api.get('/admin/teacher-control/attendance')
export const updateTeacherControlAttendance = (id, data) => api.patch(`/admin/teacher-control/attendance/${id}`, data)

export const getTeacherControlMarks = () => api.get('/admin/teacher-control/marks')
export const updateTeacherControlMark = (id, data) => api.patch(`/admin/teacher-control/marks/${id}`, data)

export const getTeacherControlRemarks = () => api.get('/admin/teacher-control/remarks')
export const updateTeacherControlRemark = (id, data) => api.patch(`/admin/teacher-control/remarks/${id}`, data)

export const getTeacherControlLeave = () => api.get('/admin/teacher-control/leave')
export const reviewTeacherControlLeave = (id, data) => api.patch(`/admin/teacher-control/leave/${id}/review`, data)

export const getTeacherControlCorrections = () => api.get('/admin/teacher-control/correction-requests')
export const reviewTeacherControlCorrection = (id, data) => api.patch(`/admin/teacher-control/correction-requests/${id}/review`, data)

export const getStudentControlCorrections = () => api.get('/admin/teacher-control/student-correction-requests')
export const reviewStudentControlCorrection = (id, data) => api.patch(`/admin/teacher-control/student-correction-requests/${id}/review`, data)

export const revokeTeacherControlLeave = (id) => api.patch(`/admin/teacher-control/leave/${id}/revoke`)
export const getTeacherControlLeaveBalances = () => api.get('/admin/teacher-control/leave/balances')
export const createTeacherControlLeaveBalance = (data) => api.post('/admin/teacher-control/leave/balances', data)
export const updateTeacherControlLeaveBalance = (teacher_id, data) => api.patch(`/admin/teacher-control/leave/balances/${teacher_id}`, data)
