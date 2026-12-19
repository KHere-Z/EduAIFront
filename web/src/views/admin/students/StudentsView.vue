<template>
  <div class="page-container">
    <div class="page-header"><div><h2>👥 学生管理</h2><p>全局学生档案 · 分配任课老师</p></div><el-button type="primary" @click="openAdd"><el-icon><Plus /></el-icon>新增学生</el-button></div>
    <div class="mb-lg"><el-input v-model="search" placeholder="搜索姓名/学校..." :prefix-icon="Search" style="width:260px" clearable /></div>
    <el-card>
      <el-table :data="students" stripe size="small" v-loading="loading">
        <el-table-column type="index" label="#" width="50" align="center"/>
        <el-table-column prop="name" label="姓名" width="90"/>
        <el-table-column prop="nickname" label="昵称" width="90"><template #default="{row}">{{ row.nickname || '-' }}</template></el-table-column>
        <el-table-column prop="username" label="账号" width="110"><template #default="{row}">{{ row.username || '-' }}</template></el-table-column>
        <el-table-column prop="gender" label="性别" width="60" align="center"/>
        <el-table-column prop="grade" label="年级" width="80" align="center"/>
        <el-table-column prop="school" label="学校" min-width="140"/>
        <el-table-column prop="contact" label="联系方式" width="130"/>
        <el-table-column prop="points" label="智学点" width="80" align="center"><template #default="{row}">{{ row.points ?? 0 }}</template></el-table-column>
        <el-table-column label="会员" width="140" align="center"><template #default="{row}"><el-tag v-if="row.membershipActive" type="success" size="small">会员·至 {{ (row.membershipExpiresAt||'').slice(0,10) }}</el-tag><el-tag v-else type="info" size="small">非会员</el-tag></template></el-table-column>
        <el-table-column label="任课老师" min-width="200">
          <template #default="{row}">
            <el-tag v-for="t in (row.teacherRelations||[])" :key="t.teacherId" size="small" type="success" style="margin:1px">{{ t.teacherName }} · {{ t.subjects?.join(',')||'' }}</el-tag>
            <span v-if="!row.teacherRelations?.length" style="color:var(--text-muted);font-size:12px">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="210" align="center"><template #default="{row}"><el-button size="small" text type="primary" @click="editStudent(row)">编辑</el-button><el-button size="small" text type="primary" :disabled="!row.userId" :title="row.userId ? '' : '该学生还没有登录账号，请先在编辑里填写账号和密码'" @click="openAssets(row)">点数/会员</el-button><el-button size="small" text type="danger" @click="del(row)">删除</el-button></template></el-table-column>
      </el-table>
    </el-card>
    <el-dialog v-model="showForm" :title="editingId?'编辑学生':'新增学生'" width="520px" destroy-on-close>
      <el-form :model="form" label-width="80px">
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="姓名"><el-input v-model="form.name"/></el-form-item></el-col><el-col :span="12"><el-form-item label="昵称"><el-input v-model="form.nickname" placeholder="选填" maxlength="50"/></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="性别"><el-select v-model="form.gender"><el-option label="男" value="男"/><el-option label="女" value="女"/></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="联系方式"><el-input v-model="form.contact"/></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="账号"><el-input v-model="form.username" :placeholder="editingId?'留空不修改':'登录用'"/></el-form-item></el-col><el-col :span="12"><el-form-item label="密码"><el-input v-model="form.password" type="password" show-password :placeholder="editingId?'留空不修改':''"/></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="年级"><el-select v-model="form.grade"><el-option v-for="g in grades" :key="g" :label="g" :value="g"/></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="学校"><el-input v-model="form.school"/></el-form-item></el-col></el-row>
        <el-form-item label="任课老师">
          <el-select v-model="form.teacherIds" multiple placeholder="可多选" style="width:100%">
            <el-option v-for="t in teachers" :key="t.userId" :label="`${t.realName} · ${t.title||''} · ${(t.subjects||[]).join(',')}`" :value="t.userId"/>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="showForm=false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></template>
    </el-dialog>
    <AdminUserAssetsDialog v-model="showAssets" :user="assetsUser" @saved="loadStudents"/>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { Search, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminStudents, createAdminStudent, updateAdminStudent, deleteAdminStudent } from '@/api/common/admin'
import { getAdminTeachers } from '@/api/common/admin'
import AdminUserAssetsDialog from '@/components/AdminUserAssetsDialog.vue'
const grades = ['一年级','二年级','三年级','四年级','五年级','六年级','初一','初二','初三','高一','高二','高三']
const search = ref(''); const loading = ref(false); const saving = ref(false)
const showForm = ref(false); const editingId = ref(null)
const showAssets = ref(false); const assetsUser = ref(null)
function openAssets(row) {
  assetsUser.value = { userId: row.userId, name: row.name, points: row.points, membershipActive: row.membershipActive, membershipExpiresAt: row.membershipExpiresAt }
  showAssets.value = true
}
const form = reactive({ name:'', nickname:'', gender:'男', username:'', password:'', contact:'', grade:'初一', school:'', teacherIds:[] })
const students = ref([]); const teachers = ref([])

async function loadStudents() {
  loading.value = true
  try { const r = await getAdminStudents({ page:1, pageSize:200, keyword: search.value }); students.value = r.list||[] }
  catch (e) { ElMessage.error(e.message||'加载失败') }
  finally { loading.value = false }
}
async function loadTeachers() { try { const r = await getAdminTeachers({ page:1, pageSize:100 }); teachers.value = r.list||[] } catch {} }
onMounted(() => { loadStudents(); loadTeachers() })

function openAdd() { editingId.value = null; Object.assign(form, { name:'', nickname:'', gender:'男', username:'', password:'', contact:'', grade:'初一', school:'', teacherIds:[] }); showForm.value = true }
function editStudent(row) {
  editingId.value = row.id; form.name = row.name||''; form.nickname = row.nickname||''; form.gender = row.gender||'男'; form.contact = row.contact||''
  form.username = row.username||''; form.password = ''
  form.grade = row.grade||''; form.school = row.school||''
  form.teacherIds = (row.teacherRelations||[]).map(t => t.teacherId)
  showForm.value = true
}
async function save() {
  if (!form.name) return ElMessage.warning('请输入姓名')
  if (!editingId.value && !form.username) return ElMessage.warning('请输入账号')
  if (!editingId.value && !form.password) return ElMessage.warning('请输入密码')
  saving.value = true
  try {
    const payload = { name:form.name, nickname:form.nickname.trim(), gender:form.gender, contact:form.contact, grade:form.grade, school:form.school, teacherIds: [...form.teacherIds] }
    // 编辑时账号/密码留空 = 不修改，不发空串，免得后端把账号清成空
    if (form.username.trim()) payload.username = form.username.trim()
    if (form.password) payload.password = form.password
    editingId.value ? await updateAdminStudent(editingId.value, payload) : await createAdminStudent(payload)
    ElMessage.success(editingId.value ? '已更新' : '已添加'); showForm.value = false; await loadStudents()
  } catch (e) { ElMessage.error(e.message||'保存失败') }
  finally { saving.value = false }
}
async function del(row) {
  await ElMessageBox.confirm('确定删除？将级联删除该学生的所有排课数据', '确认', { type:'warning' })
  try { await deleteAdminStudent(row.id); ElMessage.success('已删除'); await loadStudents() }
  catch (e) { ElMessage.error(e.message||'删除失败') }
}
</script>
<style scoped>
.mb-lg{margin-bottom:var(--space-lg)}.stat-card{text-align:center;padding:6px 0}.stat-num{font-size:30px;font-weight:700;line-height:1.3}.stat-label{font-size:13px;color:var(--text-muted);margin-top:2px}
</style>
