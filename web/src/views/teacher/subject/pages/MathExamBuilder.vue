<template>
  <div class="eb-page">
    <div class="eb-topbar">
      <el-button text @click="$router.back()">← 返回</el-button>
      <h2>📝 出卷</h2>
      <div style="display:flex;gap:8px;align-items:center">
        <el-select v-model="currentPreset" placeholder="试卷结构" size="small" style="width:160px" @change="applyPreset">
          <el-option v-for="p in presets" :key="p.name" :label="p.name" :value="p.name"/>
        </el-select>
        <el-button size="small" @click="openStruct">⚙️ 定制</el-button>
        <el-button size="small" type="primary" @click="printExam">📥 导出PDF</el-button>
      </div>
    </div>

    <div class="eb-layout">
      <!-- 左侧题库 -->
      <div class="eb-left">
        <div class="ebl-filter">
          <el-input v-model="qSearch" placeholder="搜索" size="small" clearable/>
          <el-select v-model="qGradeFilter" placeholder="年级" size="small" clearable>
            <el-option v-for="g in grades" :key="g" :label="g" :value="g"/>
          </el-select>
          <el-select v-model="qKpFilter" placeholder="知识点" size="small" clearable>
            <el-option v-for="k in kps" :key="k.id" :label="k.name" :value="k.id"/>
          </el-select>
          <el-select v-model="qTypeFilter" placeholder="来源" size="small" clearable>
            <el-option label="新题" value="NEW"/><el-option label="错题" value="WRONG"/>
          </el-select>
          <el-select v-if="qTypeFilter === 'WRONG'" v-model="qStudentFilter" placeholder="错题学生" size="small" multiple collapse-tags clearable>
            <el-option v-for="s in studentList" :key="s.studentId" :label="s.studentName" :value="String(s.studentId)"/>
          </el-select>
          <el-select v-model="qQuestionType" placeholder="题型" size="small" clearable>
            <el-option label="选择题" value="选择题"/><el-option label="填空题" value="填空题"/><el-option label="计算题" value="计算题"/><el-option label="解答题" value="解答题"/>
          </el-select>
        </div>
        <div class="ebl-list">
          <div v-for="q in filteredQuestions" :key="q.id" class="ebl-item" :class="{used: usedQids.has(q.id)}" @click="addToPaper(q)">
            <div class="ebli-title" v-html="q._titleHtml||q.title"/>
            <div class="ebli-meta">
              <el-tag size="small" :type="q.type==='NEW'?'success':'danger'">{{ q.type==='NEW'?'新题':'错题' }}</el-tag>
              <span>{{ q.gradeLevel }}</span>
            </div>
          </div>
          <el-empty v-if="!filteredQuestions.length" description="无题目" :image-size="60"/>
        </div>
      </div>

      <!-- 右侧试卷 -->
      <div class="eb-right">
        <!-- 页码切换（多页时显示） -->
        <div class="eb-pager" v-if="pages.length > 1">
          <el-button size="small" :disabled="focusPi === 0" @click="prevPage">‹ 上一页</el-button>
          <span class="eb-page-ind">第 {{ focusPi + 1 }} / {{ pages.length }} 页</span>
          <el-button size="small" :disabled="focusPi === pages.length - 1" @click="nextPage">下一页 ›</el-button>
          <el-button size="small" text type="danger" @click="delPage(focusPi)">🗑 删除本页</el-button>
        </div>
        <div class="eb-page-sheet" ref="pageSheet">
          <div class="eb-flow">
            <template v-for="b in (pages[focusPi] || [])" :key="b.key">
              <div v-if="b.type === 'title'" class="eps-header" contenteditable @keydown.enter.prevent @blur="onExamTitleBlur">{{ paperTitle || '数学试卷' }}</div>
              <div v-else-if="b.type === 'header'" class="epss-block epss-head-block" :class="{focused: focusSi===b.si}" @click.stop="focusSi=b.si">
                <div class="epss-head">
                  <span class="epss-head-title" contenteditable @keydown.enter.prevent @blur="e => onSectionTitleBlur(b.si, e)">{{ sections[b.si].title }}</span>
                  <span class="epss-count" v-if="sections[b.si].max">({{ sections[b.si].questions.length }}/{{ sections[b.si].max }})</span>
                  <span class="epss-full" v-if="sections[b.si].max && sections[b.si].questions.length >= sections[b.si].max">已满</span>
                </div>
                <div class="epss-empty" v-if="!sections[b.si].questions.length">点击左侧题目添加到此处</div>
              </div>
              <div v-else class="epss-block epss-q" :class="{focused: focusSi===b.si}" @click.stop="focusSi=b.si">
                <span class="epss-q-num">{{ b.number }}.</span>
                <div class="epss-q-main">
                  <span class="epss-q-text" contenteditable @keydown.enter.prevent @blur="e => onQuestionBlur(b.si, b.qi, e)" v-html="b.q._titleHtml||b.q.title"/>
                  <img v-if="b.q.diagramImageUrl" :src="imgUrl(b.q.diagramImageUrl)" class="epss-q-img"/>
                </div>
                <el-button size="small" text type="danger" class="epss-q-del" @click.stop="removeQuestion(b.si, b.qi)">✕</el-button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 定制结构弹窗 -->
    <el-dialog v-model="showStructDialog" title="⚙️ 定制试卷结构" width="480px" destroy-on-close>
      <el-form label-width="80px" size="small">
        <el-form-item label="名称"><el-input v-model="structForm.name" placeholder="如：标准两面"/></el-form-item>
        <div v-for="(sec, i) in structForm.sections" :key="i" style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
          <el-input v-model="sec.title" placeholder="板块名" style="width:140px"/>
          <span style="font-size:12px;color:#999">题数</span>
          <el-input-number v-model="sec.max" :min="1" :max="50" size="small" style="width:80px"/>
          <el-button size="small" text type="danger" @click="removeStructSection(i)" :disabled="structForm.sections.length<=1">✕</el-button>
        </div>
        <el-button size="small" text type="primary" @click="addStructSection">+ 添加板块</el-button>
      </el-form>
      <template #footer>
        <el-button @click="showStructDialog=false">取消</el-button>
        <el-button type="primary" @click="saveStructPreset">💾 保存并应用</el-button>
      </template>
    </el-dialog>

    <!-- 离屏测量：与试卷同宽同字体，按真实高度做流式分页 -->
    <div class="eb-measure" ref="measureEl" aria-hidden="true">
      <template v-for="b in blocks" :key="b.key">
        <div v-if="b.type === 'title'" class="eps-header">{{ paperTitle || '数学试卷' }}</div>
        <div v-else-if="b.type === 'header'" class="epss-block epss-head-block">
          <div class="epss-head">
            <span class="epss-head-title">{{ sections[b.si].title }}</span>
            <span class="epss-count" v-if="sections[b.si].max">({{ sections[b.si].questions.length }}/{{ sections[b.si].max }})</span>
            <span class="epss-full" v-if="sections[b.si].max && sections[b.si].questions.length >= sections[b.si].max">已满</span>
          </div>
          <div class="epss-empty" v-if="!sections[b.si].questions.length">点击左侧题目添加到此处</div>
        </div>
        <div v-else class="epss-block epss-q">
          <span class="epss-q-num">{{ b.number }}.</span>
          <div class="epss-q-main">
            <span class="epss-q-text" v-html="b.q._titleHtml||b.q.title"/>
            <img v-if="b.q.diagramImageUrl" :src="imgUrl(b.q.diagramImageUrl)" class="epss-q-img" @load="measureBlocks"/>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import { getKnowledgePoints } from '@/api/common/knowledge'
import { getTeacherQuestions } from '@/api/common/questions'
import { getTeacherMathStudents } from '@/api/common/admin'
import http from '@/api/request'
import { renderMarkdown } from '@/utils/markdown'
import { resolveStaticUrl } from '@/utils/url'

const router = useRouter()

const grades = ['初一·上学期','初一·下学期','初二·上学期','初二·下学期','初三·上学期','初三·下学期']
const kps = ref([])
const questions = ref([])
const usedQids = ref(new Set())
const focusPi = ref(0); const focusSi = ref(0)
const pageSheet = ref(null)

const qSearch = ref(''); const qGradeFilter = ref(''); const qKpFilter = ref(null); const qTypeFilter = ref(''); const qStudentFilter = ref([]); const qQuestionType = ref('')
const studentList = ref([])

const filteredQuestions = computed(() => questions.value.filter(q => {
  if (qSearch.value && !(q.title||'').includes(qSearch.value)) return false
  if (qGradeFilter.value && q.gradeLevel !== qGradeFilter.value) return false
  if (qKpFilter.value && !(q.knowledgePointIds||'').split(',').includes(String(qKpFilter.value))) return false
  if (qTypeFilter.value && q.type !== qTypeFilter.value) return false
  // 错题来源学生筛选：题目 studentId 需命中已选学生（错题才有 studentId）
  if (qTypeFilter.value === 'WRONG' && qStudentFilter.value.length && !qStudentFilter.value.includes(String(q.studentId))) return false
  if (qQuestionType.value && q.questionType !== qQuestionType.value) return false
  return true
}))

// 试卷内容：按「板块」顺序平铺成一串内容块，再按页面可用高度流式分页
// 一页可用高度 = 1122 - 上下各 45 padding = 1032，留 2px 余量避免裁切
const PAGE_CONTENT_H = 1030
const paperTitle = ref('数学试卷')
const sections = ref([
  { title: '一、选择题', max: 8, questions: [] },
  { title: '二、填空题', max: 8, questions: [] },
  { title: '三、解答题', max: 13, questions: [] },
])
const blockHeights = ref({})
const measureEl = ref(null)

// 流式内容块：试卷标题 → 每个板块的标题块 + 该板块各题（题号全卷连续）
const blocks = computed(() => {
  const list = [{ type: 'title', key: 'title' }]
  let n = 0
  sections.value.forEach((s, si) => {
    list.push({ type: 'header', key: `h-${si}`, si })
    s.questions.forEach((q, qi) => { n++; list.push({ type: 'question', key: `q-${si}-${qi}`, si, qi, q, number: n }) })
  })
  return list
})

// 贪心分页：块放不下就换页；题型标题与它的第一道题不拆开（标题在页尾放不下时一起顺延）
function layoutPages(list, heights, H) {
  const out = []
  let page = []
  let used = 0
  const flush = () => { if (page.length) { out.push(page); page = []; used = 0 } }
  for (const b of list) {
    const h = heights[b.key] || 0
    if (used + h > H && page.length) {
      const last = page[page.length - 1]
      // 上一块是题型标题、当前是它的第一道题且放不下：把标题一起带到下一页
      if (last.type === 'header' && b.type === 'question' && last.si === b.si && page.length > 1) {
        const lh = heights[last.key] || 0
        page.pop()
        flush()
        page.push(last); used = lh
      } else {
        flush()
      }
    }
    page.push(b)
    used += h
  }
  flush()
  return out.length ? out : [[]]
}

const pages = computed(() => layoutPages(blocks.value, blockHeights.value, PAGE_CONTENT_H))
watch(() => pages.value.length, n => { if (focusPi.value >= n) focusPi.value = Math.max(0, n - 1) })
watch(blocks, () => { measureBlocks() })

// 用离屏容器量每块真实高度（含上下 margin，flex 列内 margin 不折叠）
async function measureBlocks() {
  await nextTick()
  const el = measureEl.value
  if (!el) return
  const heights = {}
  Array.from(el.children).forEach((node, i) => {
    const b = blocks.value[i]
    if (!b) return
    const cs = window.getComputedStyle(node)
    heights[b.key] = node.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0)
  })
  blockHeights.value = heights
}

// 标题/题干编辑统一在 blur 时提交，避免边输入边回写响应式导致光标跳回开头（表现为多字/颠倒）
function onExamTitleBlur(e) {
  const t = (e.target.innerText || '').trim()
  paperTitle.value = t || '数学试卷'
  measureBlocks()
}
function onSectionTitleBlur(si, e) {
  const title = (e.target.innerText || '').trim()
  if (!title) return
  sections.value[si].title = title
  measureBlocks()
}
async function onQuestionBlur(si, qi, e) {
  const q = sections.value[si]?.questions?.[qi]
  if (!q) return
  const text = e.target.innerText
  if (!text || !text.trim()) return
  q.title = text
  q._titleHtml = await renderMarkdown(text)
  await measureBlocks()
}

async function addToPaper(q) {
  if (usedQids.value.has(q.id)) return
  const si = Math.max(0, Math.min(focusSi.value, sections.value.length - 1))
  const sec = sections.value[si]
  if (sec.max && sec.questions.length >= sec.max) { ElMessage.warning(`「${sec.title}」已满`); return }
  usedQids.value.add(q.id)
  sec.questions.push({ ...q })
  usedQids.value = new Set(usedQids.value)
  const newKey = `q-${si}-${sec.questions.length - 1}`
  await measureBlocks()
  // 跳到新题所在页（题被挤到下一页时也跟过去），方便继续添加
  const pi = pages.value.findIndex(p => p.some(b => b.key === newKey))
  if (pi >= 0) focusPi.value = pi
}

function imgUrl(url) {
  if (!url) return ''
  if (url.startsWith('data:')) return url
  // http 地址也交给 resolveStaticUrl：COS 桶域名会改写成同源 /cos-images/
  if (url.startsWith('http')) return resolveStaticUrl(url)
  if (url.startsWith('/')) return resolveStaticUrl(url)
  return url
}

function removeQuestion(si, qi) {
  const sec = sections.value[si]
  const q = sec?.questions?.[qi]
  if (!q) return
  if (q.id) usedQids.value.delete(q.id)
  sec.questions.splice(qi, 1)
  usedQids.value = new Set(usedQids.value)
  measureBlocks()
}

// 删除当前页所有题目（页是流式分页算出来的，删页 = 删掉落在该页的题）
function delPage(pi) {
  if (pages.value.length <= 1) return
  const targets = (pages.value[pi] || []).filter(b => b.type === 'question').map(b => ({ si: b.si, qi: b.qi }))
  targets.sort((a, b) => b.si - a.si || b.qi - a.qi)
  for (const { si, qi } of targets) {
    const q = sections.value[si]?.questions?.[qi]
    if (!q) continue
    if (q.id) usedQids.value.delete(q.id)
    sections.value[si].questions.splice(qi, 1)
  }
  usedQids.value = new Set(usedQids.value)
  measureBlocks()
}

// 预设
const PRESET_KEY = 'exam_builder_presets'
const defaultPresets = [
  { name:'标准两面(8-8-13)', sections:[{title:'一、选择题',max:8},{title:'二、填空题',max:8},{title:'三、解答题',max:13}] },
  { name:'测试卷(10-5-10)', sections:[{title:'一、选择题',max:10},{title:'二、填空题',max:5},{title:'三、解答题',max:10}] },
  { name:'练习卷(6-6-8)', sections:[{title:'一、选择题',max:6},{title:'二、填空题',max:6},{title:'三、解答题',max:8}] },
]
const presets = ref([])
const currentPreset = ref('')
const showStructDialog = ref(false)
const structForm = ref({ name:'', sections:[{title:'一、选择题',max:8},{title:'二、填空题',max:8},{title:'三、解答题',max:13}] })

function loadPresets() {
  try { presets.value = JSON.parse(localStorage.getItem(PRESET_KEY)||'[]') } catch {}
  if (!presets.value.length) presets.value = [...defaultPresets]
}
function savePresets() { localStorage.setItem(PRESET_KEY, JSON.stringify(presets.value)) }

function applyPreset(name) {
  const p = presets.value.find(p => p.name === name)
  if (!p) return
  sections.value = p.sections.map(s => ({ title: s.title, max: s.max, questions: [] }))
  paperTitle.value = '数学试卷'
  focusPi.value = 0; focusSi.value = 0
  measureBlocks()
}

function openStruct() {
  structForm.value = JSON.parse(JSON.stringify({ name:'', sections:[{title:'一、选择题',max:8},{title:'二、填空题',max:8},{title:'三、解答题',max:13}] }))
  showStructDialog.value = true
}

function addStructSection() { structForm.value.sections.push({ title:'', max:5 }) }
function removeStructSection(i) { if (structForm.value.sections.length > 1) structForm.value.sections.splice(i, 1) }

function saveStructPreset() {
  if (!structForm.value.name.trim()) { ElMessage.warning('请输入名称'); return }
  const idx = presets.value.findIndex(p => p.name === structForm.value.name.trim())
  const entry = { name: structForm.value.name.trim(), sections: structForm.value.sections.filter(s => s.title.trim()) }
  if (idx >= 0) presets.value[idx] = entry; else presets.value.push(entry)
  savePresets()
  currentPreset.value = entry.name
  applyPreset(entry.name)
  showStructDialog.value = false
}

function prevPage() { if (focusPi.value > 0) focusPi.value-- }
function nextPage() { if (focusPi.value < pages.value.length - 1) focusPi.value++ }

// 按当前分页结果生成导出 payload。
// 板块跨页延续时，续页不再重复题型标题（title 传空串，后端跳过板块标题渲染）
function buildPdfPayload() {
  return {
    title: paperTitle.value || '数学试卷',
    pages: pages.value.map(pageBlocks => {
      const out = []
      let cur = null
      for (const b of pageBlocks) {
        if (b.type === 'header') {
          cur = { si: b.si, title: sections.value[b.si].title, questions: [] }
          out.push(cur)
        } else if (b.type === 'question') {
          if (!cur || cur.si !== b.si) {
            cur = { si: b.si, title: '', questions: [] }
            out.push(cur)
          }
          cur.questions.push({ number: b.number, title: b.q.title || '', imageUrl: b.q.diagramImageUrl || '' })
        }
      }
      return { sections: out.map(s => ({ title: s.title, questions: s.questions })) }
    })
  }
}

async function printExam() {
  try {
    const { useAuthStore } = await import('@/store/auth')
    const token = useAuthStore().token
    // 走统一 http（响应拦截器已解包 { code, message, data }），原来裸 fetch 拿的是外层对象，
    // mem.active 永远是 undefined，导致会员也被判成非会员
    const mem = await http.get('/user/membership', { silent: true }).catch(() => null)
    if (!mem?.active) {
      await ElMessageBox.confirm('出卷导出 PDF 为会员专享功能，开通会员后即可使用。是否前往开通？', '会员专享', { confirmButtonText:'去开通', cancelButtonText:'取消', type:'warning' })
        .then(() => router.push('/teacher/recharge'))
      return
    }
    const payload = buildPdfPayload()
    const res = await fetch('/api/v1/teacher/exam-builder/export-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' },
      body: JSON.stringify(payload)
    })
    if (!res.ok) throw new Error('导出失败')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = '数学试卷.pdf'; a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    ElMessage.error('PDF 导出失败')
  }
}

onMounted(async () => {
  loadPresets()
  if (presets.value.length) { currentPreset.value = presets.value[0].name; applyPreset(presets.value[0].name) }
  try { const r = await getKnowledgePoints({ subject:'math', pageSize:200 }); kps.value = r.list||[] } catch {}
  try { const r = await getTeacherQuestions({ subject:'math', pageSize:200 }); questions.value = (r.list||[]).map(q => ({...q})); for (const q of questions.value) { if (q.title) q._titleHtml = await renderMarkdown(q.title) } } catch {}
  try { const r = await getTeacherMathStudents(); studentList.value = Array.isArray(r) ? r : (r?.data ?? []) } catch {}
  nextTick(measureBlocks)
  if (document.fonts?.ready) document.fonts.ready.then(() => measureBlocks()).catch(() => {})
})
</script>

<style scoped>
.eb-page{height:100vh;display:flex;flex-direction:column;background:var(--color-bg)}
.eb-topbar{display:flex;align-items:center;justify-content:space-between;padding:8px 16px;background:#fff;border-bottom:1px solid var(--color-border);flex-shrink:0}
.eb-topbar h2{font-size:18px;font-weight:700}
.eb-layout{flex:1;display:flex;overflow:hidden}
.eb-left{width:300px;flex-shrink:0;border-right:1px solid var(--color-border);display:flex;flex-direction:column;background:#fff}
.ebl-filter{padding:10px;display:flex;flex-direction:column;gap:6px;border-bottom:1px solid var(--color-border-light)}
.ebl-list{flex:1;overflow-y:auto;padding:8px}
.ebl-item{padding:10px 12px;border-radius:8px;cursor:pointer;transition:.15s;margin-bottom:4px;border:1px solid transparent}
.ebl-item:hover{background:var(--color-primary-bg);border-color:var(--color-primary-light)}
.ebl-item.used{opacity:.35;pointer-events:none;background:#f5f5f5}
.ebli-title{font-size:13px;line-height:1.6;color:#333;word-break:break-word}
.ebli-title :deep(.katex){font-size:.85em}
.ebli-meta{display:flex;gap:6px;align-items:center;margin-top:4px;font-size:11px;color:#999}
.eb-right{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column;align-items:center;gap:20px;background:#e0e0e0}
.eb-pager{display:flex;align-items:center;gap:12px;flex-shrink:0}
.eb-page-ind{font-size:13px;color:#555;min-width:80px;text-align:center}
.eb-page-sheet{width:794px;height:1122px;flex-shrink:0;background:#fff;padding:45px 68px;box-shadow:0 2px 16px rgba(0,0,0,.1);font-family:SimSun,serif;color:#333;overflow:hidden}
.eps-header{text-align:center;font-size:22px;font-weight:700;margin-bottom:8px;outline:none;padding:4px}
.eps-header:focus{background:rgba(99,102,241,.06)}
.eps-meta{display:flex;gap:16px;justify-content:center;font-size:14px;color:#555;align-items:center;margin-bottom:24px}
.page-del{flex-shrink:0;margin-left:auto}
/* 流式排版：页面内容由内容块按真实高度贪心分页而来 */
.eb-flow{display:flex;flex-direction:column}
.eb-measure{position:absolute;left:-99999px;top:0;width:658px;display:flex;flex-direction:column;font-family:SimSun,serif;color:#333;visibility:hidden;pointer-events:none}
.epss-block{border-radius:6px;transition:background .15s;cursor:pointer}
.epss-block.focused{background:rgba(99,102,241,.05);box-shadow:0 0 0 2px rgba(99,102,241,.15)}
.epss-head-block{padding:4px;margin-top:12px;margin-bottom:10px}
.epss-head-block .epss-head{margin-bottom:4px;padding:0}
.epss-head{display:flex;align-items:center;gap:6px;font-size:15px;font-weight:700;padding:4px}
.epss-head-title{outline:none;padding:2px 4px;border-radius:4px}
.epss-head-title:focus{background:rgba(99,102,241,.06)}
.epss-count{font-size:11px;color:var(--text-muted);font-weight:400}
.epss-full{font-size:11px;color:#EF4444;font-weight:600;margin-left:6px}
.epss-q{display:flex;align-items:flex-start;gap:4px;margin-bottom:8px;font-size:14px;line-height:1.8;padding:4px;border-radius:4px;position:relative}
.epss-q:hover{background:rgba(99,102,241,.04)}
.epss-q-num{font-weight:600;flex-shrink:0}
.epss-q-main{flex:1;min-width:0;padding-right:22px}
.epss-q-text{outline:none;min-height:1em}
.epss-q-text:focus{background:rgba(99,102,241,.06);border-radius:4px}
.epss-q-img{max-width:200px;max-height:160px;display:block;margin-top:6px;border-radius:6px;border:1px solid var(--color-border)}
.epss-q-del{visibility:hidden;position:absolute;right:4px;top:4px}
.epss-q:hover .epss-q-del{visibility:visible}
.epss-empty{font-size:13px;color:#ccc;text-align:center;padding:12px;border:1px dashed #e0e0e0;border-radius:6px}
</style>
