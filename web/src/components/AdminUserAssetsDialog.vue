<template>
  <el-dialog
    :model-value="modelValue"
    @update:model-value="v => emit('update:modelValue', v)"
    :title="`智学点 / 会员 · ${user?.name || ''}`"
    width="460px"
    destroy-on-close
  >
    <el-form label-width="110px">
      <el-form-item label="当前智学点">
        <span>{{ user?.points ?? 0 }}</span>
      </el-form-item>
      <el-form-item label="设置为智学点">
        <el-input-number v-model="pointsVal" :min="0" :max="99999999" :step="1" :precision="0" controls-position="right" style="width:180px"/>
      </el-form-item>
      <el-form-item label="当前会员">
        <el-tag v-if="user?.membershipActive" type="success" size="small">会员 · 至 {{ fmtDate(user.membershipExpiresAt) }}</el-tag>
        <el-tag v-else type="info" size="small">非会员</el-tag>
      </el-form-item>
      <el-form-item label="会员期限(天)">
        <el-input-number v-model="days" :min="1" :max="3650" :step="1" :precision="0" :value-on-clear="null" controls-position="right" placeholder="留空不修改" style="width:180px"/>
        <div style="margin-top:8px;display:flex;gap:6px">
          <el-button v-for="d in quickDays" :key="d" size="small" @click="days = d">{{ d }}天</el-button>
        </div>
        <div class="aua-hint">已有有效会员则在当前到期时间上顺延；否则从今天起算。最小 1 天，留空不修改会员。</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { setAdminUserPoints, grantAdminUserMembership } from '@/api/common/admin'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  // { userId, name, points, membershipActive, membershipExpiresAt }
  user: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'saved'])

const quickDays = [7, 30, 90, 365]
const pointsVal = ref(0)
const days = ref(null)
const saving = ref(false)

// 每次打开都按当前数据重置，避免带上一次弹窗的输入
watch(() => props.modelValue, (open) => {
  if (open) {
    pointsVal.value = Number(props.user?.points ?? 0)
    days.value = null
  }
})

function fmtDate(v) { return v ? String(v).replace('T', ' ').slice(0, 10) : '-' }

async function save() {
  const uid = props.user?.userId
  if (!uid) { ElMessage.warning('该用户还没有登录账号'); return }
  const p = Number(pointsVal.value)
  if (!Number.isFinite(p) || p < 0) { ElMessage.warning('智学点不能为负数'); return }
  const d = (days.value === null || days.value === undefined || days.value === '') ? null : Number(days.value)
  if (d !== null && (!Number.isInteger(d) || d < 1)) { ElMessage.warning('会员期限至少 1 天'); return }
  const pointsChanged = p !== Number(props.user?.points ?? 0)
  if (!pointsChanged && d === null) { ElMessage.warning('没有需要保存的修改'); return }
  saving.value = true
  try {
    if (pointsChanged) await setAdminUserPoints(uid, p)
    if (d !== null) await grantAdminUserMembership(uid, d)
    ElMessage.success('已保存')
    emit('update:modelValue', false)
    emit('saved')
  } catch (e) { ElMessage.error(e.message || '保存失败') }
  finally { saving.value = false }
}
</script>

<style scoped>
.aua-hint{font-size:12px;color:#999;line-height:1.6;margin-top:6px}
</style>
