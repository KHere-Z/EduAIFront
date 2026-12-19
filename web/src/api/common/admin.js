import http from '@/api/request'

// === 学生管理 ===
export function getAdminStudents(params) { return http.get('/admin/students', { params }) }
export function createAdminStudent(data)    { return http.post('/admin/students', data) }
export function updateAdminStudent(id, data){ return http.put(`/admin/students/${id}`, data) }
export function deleteAdminStudent(id)      { return http.delete(`/admin/students/${id}`) }

// === 老师管理 ===
export function getAdminTeachers(params)    { return http.get('/admin/teachers', { params }) }
export function getAdminTeacher(userId)      { return http.get(`/admin/teachers/${userId}`) }
export function createAdminTeacher(data)     { return http.post('/admin/teachers', data) }
export function updateAdminTeacher(id, data) { return http.put(`/admin/teachers/${id}`, data) }
export function deleteAdminTeacher(id)       { return http.delete(`/admin/teachers/${id}`) }

// === 用户资产（智学点 / 会员） ===
export function setAdminUserPoints(userId, points)       { return http.put(`/admin/users/${userId}/points`, { points }) }
export function grantAdminUserMembership(userId, days)   { return http.put(`/admin/users/${userId}/membership`, { days }) }

// === 概览统计 ===
export function getAdminStats()              { return http.get('/admin/stats') }
export function getAdminRealtimeStats()      { return http.get('/admin/stats/realtime') }

// === 老师学生 ===
export function getTeacherMathStudents()     { return http.get('/teacher/math-students') }

// === 系统设置 ===
export function getAdminSettings()           { return http.get('/admin/settings') }
export function updateAdminSettings(data)    { return http.put('/admin/settings', data) }
export function getAdminModels()             { return http.get('/admin/settings/models') }

// === 模型管理 ===
export function getModels()                  { return http.get('/admin/models') }
export function createModel(data)            { return http.post('/admin/models', data) }
export function updateModel(id, data)        { return http.put(`/admin/models/${id}`, data) }
export function deleteModel(id)              { return http.delete(`/admin/models/${id}`) }

// === 反馈系统 ===
export function getTeacherFeedbacks(params)  { return http.get('/teacher/feedbacks', { params }) }
export function createTeacherFeedback(data)  { return http.post('/teacher/feedbacks', data) }
export function deleteTeacherFeedback(id)    { return http.delete(`/teacher/feedbacks/${id}`) }
export function getStudentFeedbacks(params)  { return http.get('/student/feedbacks', { params }) }
