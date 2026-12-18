<template>
  <!-- FDPG-6: Admin edits and releases the guide page (page 2) and the final-check statements (page 9). Prototype
       #/admin/guide. A picture is a block of its own, with its alternative text in German and English. -->
  <div class="admin-guide fdpg-input-frame" data-testid="admin-guide" v-loading="isLoading">
    <div class="admin-guide__header">
      <h2 class="title">{{ t('sidebar.guidePage') }}</h2>
      <div class="admin-guide__state">
        <el-tag v-if="released" type="success" data-testid="guide-released-version">
          {{ t('admin.guide_releasedVersion', { version: released.version }) }}
        </el-tag>
        <el-tag v-else type="info" data-testid="guide-released-version">{{ t('admin.guide_nothingReleased') }}</el-tag>
        <el-tag v-if="hasDraft" type="warning" data-testid="guide-draft-state">
          {{
            draft?.basedOnVersion
              ? t('admin.guide_draftBasedOn', { version: draft.basedOnVersion })
              : t('admin.guide_draft')
          }}
        </el-tag>
      </div>
    </div>
    <p class="lead">{{ t('admin.guide_lead') }}</p>

    <div class="admin-guide__toolbar">
      <el-radio-group v-model="language" size="small" data-testid="guide-language">
        <el-radio-button value="de">{{ t('admin.guide_german') }}</el-radio-button>
        <el-radio-button value="en">{{ t('admin.guide_english') }}</el-radio-button>
      </el-radio-group>
      <span class="admin-guide__save-state muted small" data-testid="guide-save-state">
        {{ saveStateText }}
      </span>
      <div class="admin-guide__actions">
        <el-button :disabled="!hasDraft || isBusy" data-testid="guide-discard" @click="discard">
          {{ t('admin.guide_discardDraft') }}
        </el-button>
        <el-button
          type="primary"
          :disabled="!canRelease"
          :loading="isReleasing"
          data-testid="guide-release"
          @click="release"
        >
          {{ t('admin.guide_release', { version: nextVersion }) }}
        </el-button>
      </div>
    </div>

    <el-alert
      v-if="errors.length"
      type="error"
      :closable="false"
      show-icon
      class="admin-guide__problems"
      :title="t('admin.guide_fixBeforeRelease')"
      data-testid="guide-errors"
    >
      <ul>
        <li v-for="(problem, index) in errors" :key="index">{{ problemText(problem) }}</li>
      </ul>
    </el-alert>
    <el-alert
      v-if="warnings.length"
      type="warning"
      :closable="false"
      show-icon
      class="admin-guide__problems"
      :title="t('admin.guide_warnings')"
      data-testid="guide-warnings"
    >
      <ul>
        <li v-for="(problem, index) in warnings" :key="index">{{ problemText(problem) }}</li>
      </ul>
    </el-alert>

    <el-tabs v-model="tab">
      <el-tab-pane :label="t('admin.guide_tabGuide')" name="guide">
        <p class="muted small">{{ t('admin.guide_guideHint') }}</p>
        <div
          v-for="(block, index) in blocks"
          :key="keyOf(block)"
          class="admin-guide__item"
          :data-testid="`guide-block-${index + 1}`"
        >
          <div class="admin-guide__item-head">
            <strong>{{ index + 1 }}. {{ t(blockTypeKey(block.type)) }}</strong>
            <span class="admin-guide__item-tools">
              <el-button
                link
                :icon="ArrowUp"
                :disabled="index === 0"
                :aria-label="t('admin.guide_moveUp')"
                @click="move(blocks, index, -1)"
              />
              <el-button
                link
                :icon="ArrowDown"
                :disabled="index === blocks.length - 1"
                :aria-label="t('admin.guide_moveDown')"
                @click="move(blocks, index, 1)"
              />
              <el-button
                link
                type="danger"
                :icon="Delete"
                :aria-label="t('admin.guide_remove')"
                @click="blocks.splice(index, 1)"
              />
            </span>
          </div>
          <el-input
            v-if="block.type === GuideBlockType.Heading"
            v-model="textOf(block)[language]"
            :maxlength="LIMITS.plainText"
            :placeholder="t('admin.guide_headingPlaceholder')"
            :data-testid="`guide-block-${index + 1}-input`"
          />
          <template v-else-if="block.type === GuideBlockType.List">
            <div v-for="(item, itemIndex) in block.items" :key="itemIndex" class="admin-guide__list-item">
              <el-input
                v-model="item[language]"
                :maxlength="LIMITS.plainText"
                :placeholder="t('admin.guide_listItemPlaceholder')"
                :data-testid="`guide-block-${index + 1}-item-${itemIndex + 1}`"
              />
              <el-button
                link
                type="danger"
                :icon="Delete"
                :disabled="(block.items?.length ?? 0) <= 1"
                :aria-label="t('admin.guide_remove')"
                @click="block.items?.splice(itemIndex, 1)"
              />
            </div>
            <el-button
              size="small"
              :disabled="(block.items?.length ?? 0) >= LIMITS.listItems"
              @click="block.items?.push({})"
            >
              {{ t('admin.guide_addListItem') }}
            </el-button>
          </template>
          <div v-else-if="block.type === GuideBlockType.Image" class="admin-guide__image">
            <FdpgTextImage
              v-if="block.imageId"
              class="admin-guide__image-preview"
              :image-id="block.imageId"
              :load="loadImage"
              :alt="altOf(block)[language] ?? ''"
            />
            <label class="admin-guide__image-label" :for="`guide-block-${index + 1}-alt`">
              {{ t('textImage.alt') }} ({{ languageName(language) }})
            </label>
            <el-input
              :id="`guide-block-${index + 1}-alt`"
              v-model="altOf(block)[language]"
              :maxlength="TEXT_IMAGE_LIMITS.altText"
              show-word-limit
              :data-testid="`guide-block-${index + 1}-alt`"
            />
          </div>
          <FdpgTextEditor
            v-else
            :key="`${keyOf(block)}-${language}`"
            v-model="textOf(block)[language]"
            :max-length="LIMITS.formattedText"
            :formats="TEXT_FORMATS"
            :data-testid="`guide-block-${index + 1}-editor`"
          />
        </div>
        <p v-if="!blocks.length" class="muted" data-testid="guide-no-blocks">{{ t('admin.guide_noBlocks') }}</p>
        <div class="admin-guide__add">
          <el-button
            v-for="type in BLOCK_TYPES"
            :key="type"
            size="small"
            :disabled="blocks.length >= LIMITS.blocks"
            :data-testid="`guide-add-${type.toLowerCase()}`"
            @click="addBlock(type)"
          >
            {{ t('admin.guide_add', { type: t(blockTypeKey(type)) }) }}
          </el-button>
        </div>
      </el-tab-pane>

      <el-tab-pane :label="t('admin.guide_tabStatements')" name="statements">
        <p class="muted small">{{ t('admin.guide_statementsHint') }}</p>
        <div
          v-for="(statement, index) in statements"
          :key="keyOf(statement)"
          class="admin-guide__item"
          :data-testid="`guide-statement-${index + 1}`"
        >
          <div class="admin-guide__item-head">
            <strong>{{ t('admin.guide_statementNumber', { number: index + 1 }) }}</strong>
            <span class="admin-guide__item-tools">
              <el-button
                link
                :icon="ArrowUp"
                :disabled="index === 0"
                :aria-label="t('admin.guide_moveUp')"
                @click="move(statements, index, -1)"
              />
              <el-button
                link
                :icon="ArrowDown"
                :disabled="index === statements.length - 1"
                :aria-label="t('admin.guide_moveDown')"
                @click="move(statements, index, 1)"
              />
              <el-button
                link
                type="danger"
                :icon="Delete"
                :aria-label="t('admin.guide_remove')"
                @click="statements.splice(index, 1)"
              />
            </span>
          </div>
          <FdpgTextEditor
            :key="`${keyOf(statement)}-${language}`"
            v-model="statement.text[language]"
            :max-length="LIMITS.statementText"
            :formats="TEXT_FORMATS"
            :data-testid="`guide-statement-${index + 1}-editor`"
          />
        </div>
        <p v-if="!statements.length" class="muted" data-testid="guide-no-statements">
          {{ t('admin.guide_noStatements') }}
        </p>
        <el-button
          size="small"
          :disabled="statements.length >= LIMITS.statements"
          data-testid="guide-add-statement"
          @click="addStatement"
        >
          {{ t('admin.guide_addStatement') }}
        </el-button>
      </el-tab-pane>

      <el-tab-pane :label="t('admin.guide_tabPreview')" name="preview">
        <p class="muted small">{{ t('admin.guide_previewHint') }}</p>
        <div v-if="preview" class="admin-guide__preview" data-testid="guide-preview">
          <h3>{{ t('sidebar.Guide') }}</h3>
          <GuideContent :blocks="preview.blocks" :language="language" />
          <h3>{{ t('admin.guide_previewStatements') }}</h3>
          <div
            v-for="statement in preview.statements"
            :key="statement.statementId"
            class="admin-guide__preview-statement"
          >
            <el-checkbox disabled />
            <div class="fdpg-formatted-text" v-html="localizedText(statement.text, language)" />
          </div>
          <p v-if="!preview.statements.length" class="muted">{{ t('admin.guide_noStatements') }}</p>
        </div>
        <p v-else class="muted">{{ t('admin.guide_nothingToPreview') }}</p>
      </el-tab-pane>
    </el-tabs>

    <TextImageDialog v-model="isImageDialogOpen" :upload="uploadImage" @added="addImageBlock" />
  </div>
</template>

<script setup lang="ts">
import FdpgTextEditor from '@/components/FdpgTextEditor.vue'
import GuideContent from '@/components/guide/GuideContent.vue'
import FdpgTextImage from '@/components/text-image/FdpgTextImage.vue'
import TextImageDialog from '@/components/text-image/TextImageDialog.vue'
import { TEXT_EDITOR_FORMATS } from '@/utils/text-editor-formats.util'
import useNotifications from '@/composables/use-notifications'
import { GuideService } from '@/services/guide/guide.service'
import type { ILocalizedText } from '@/types/data-source-config.types'
import {
  GuideBlockType,
  GuideProblemCode,
  type IFinalCheckStatement,
  type IGuideBlock,
  type IGuideDraft,
  type IGuideProblem,
  type IGuideVersion,
} from '@/types/guide.types'
import { TEXT_IMAGE_LIMITS, type ITextImage } from '@/types/text-image.types'
import { httpStatus } from '@/utils/data-source-key.util'
import { localizedText } from '@/utils/localized-text.util'
import { ArrowDown, ArrowUp, Delete } from '@element-plus/icons-vue'
import axios from 'axios'
import { ElMessageBox } from 'element-plus'
import { debounce } from 'lodash-es'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

type Language = 'de' | 'en'

/** The API's limits (`GUIDE_LIMITS` in fdpg-api). */
const LIMITS = {
  blocks: 100,
  listItems: 50,
  statements: 50,
  plainText: 1000,
  formattedText: 10000,
  statementText: 1000,
} as const
const BLOCK_TYPES = [
  GuideBlockType.Heading,
  GuideBlockType.Text,
  GuideBlockType.List,
  GuideBlockType.Note,
  GuideBlockType.Image,
]
/** The editor keeps only what the API stores, so a pasted picture does not appear and then vanish on save. */
const TEXT_FORMATS = TEXT_EDITOR_FORMATS
const SAVE_DELAY_MS = 1500

const { t, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const service = new GuideService()
const isImageDialogOpen = ref(false)
const loadImage = (imageId: string) => service.getImage(imageId)
const uploadImage = (file: File) => service.uploadImage(file)

const isLoading = ref(false)
const isSaving = ref(false)
const isReleasing = ref(false)
const tab = ref('guide')
const language = ref<Language>(locale.value?.toLowerCase().startsWith('en') ? 'en' : 'de')

const released = ref<IGuideVersion>()
/** The draft as the API last stored it (texts cleaned); the preview shows it. */
const draft = ref<IGuideDraft>()
const blocks = ref<IGuideBlock[]>([])
const statements = ref<IFinalCheckStatement[]>([])
/** Changes not saved yet. */
const isDirty = ref(false)
let isApplyingLoad = false
let isSaveQueued = false

const hasDraft = computed(() => !!draft.value)
const nextVersion = computed(() => (released.value?.version ?? 0) + 1)
const errors = computed(() => (draft.value?.problems ?? []).filter((problem) => problem.level === 'ERROR'))
const warnings = computed(() => (draft.value?.problems ?? []).filter((problem) => problem.level === 'WARNING'))
const isBusy = computed(() => isSaving.value || isReleasing.value || isLoading.value)
const canRelease = computed(() => hasDraft.value && !isDirty.value && !isBusy.value && !errors.value.length)
const preview = computed<IGuideVersion | undefined>(() => draft.value ?? released.value)
const saveStateText = computed(() => {
  if (isSaving.value || isDirty.value) {
    return t('admin.guide_saving')
  }
  return hasDraft.value ? t('admin.guide_draftSaved') : t('admin.guide_noDraft')
})

// Stable keys for the list items while they move; never sent to the API.
const keys = new WeakMap<object, number>()
let nextKey = 1
const keyOf = (item: object): number => {
  if (!keys.has(item)) {
    keys.set(item, nextKey++)
  }
  return keys.get(item)!
}

const blockTypeKey = (type: GuideBlockType) =>
  ({
    [GuideBlockType.Heading]: 'admin.guide_blockHeading',
    [GuideBlockType.Text]: 'admin.guide_blockText',
    [GuideBlockType.List]: 'admin.guide_blockList',
    [GuideBlockType.Note]: 'admin.guide_blockNote',
    [GuideBlockType.Image]: 'admin.guide_blockImage',
  })[type]

/** The block's text, created on first use so that `v-model` can write into it. */
const textOf = (block: IGuideBlock): ILocalizedText => {
  if (!block.text) {
    block.text = {}
  }
  return block.text
}

/** The picture's alternative text, created on first use so that `v-model` can write into it. */
const altOf = (block: IGuideBlock): ILocalizedText => {
  if (!block.alt) {
    block.alt = {}
  }
  return block.alt
}

/** One block as the API takes it: only the fields of its type. */
const blockToSave = (block: IGuideBlock): IGuideBlock => {
  if (block.type === GuideBlockType.Image) {
    return { type: block.type, imageId: block.imageId, alt: { de: block.alt?.de, en: block.alt?.en } }
  }
  if (block.type === GuideBlockType.List) {
    return { type: block.type, items: (block.items ?? []).map((item) => ({ de: item.de, en: item.en })) }
  }
  return { type: block.type, text: { de: block.text?.de, en: block.text?.en } }
}

const copyOf = (version: Pick<IGuideVersion, 'blocks' | 'statements'>) => ({
  blocks: version.blocks.map(blockToSave),
  statements: version.statements.map((statement) => ({
    statementId: statement.statementId,
    text: { ...statement.text },
  })),
})

const applyContent = async (version: Pick<IGuideVersion, 'blocks' | 'statements'> | undefined) => {
  isApplyingLoad = true
  const content = version ? copyOf(version) : { blocks: [], statements: [] }
  blocks.value = content.blocks
  statements.value = content.statements
  isDirty.value = false
  // The deep watcher runs before the next tick ends; it must not count the load as a change.
  await nextTick()
  isApplyingLoad = false
}

const load = async () => {
  isLoading.value = true
  try {
    const [loadedDraft, current] = await Promise.all([service.getDraft(), service.getCurrent()])
    draft.value = loadedDraft
    released.value = current
    // Without a draft, editing starts from the released version; the first change creates the draft.
    await applyContent(loadedDraft ?? current)
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

/** The save that runs now, with any save queued behind it; "Discard draft" waits for it. */
let runningSave: Promise<void> = Promise.resolve()
const save = async () => {
  if (isSaving.value) {
    isSaveQueued = true
    return
  }
  runningSave = saveNow()
  await runningSave
}
const saveNow = async () => {
  isSaving.value = true
  isDirty.value = false
  // The statement objects as sent: Admin may add, move or remove statements while the save runs.
  const sentStatements = [...statements.value]
  try {
    const saved = await service.saveDraft({
      blocks: blocks.value.map(blockToSave),
      statements: sentStatements.map((statement) => ({
        statementId: statement.statementId,
        text: { de: statement.text.de, en: statement.text.en },
      })),
    })
    draft.value = saved
    // New statements get their id from the API, in the order they were sent.
    saved.statements.forEach((statement, index) => {
      const sent = sentStatements[index]
      if (sent && !sent.statementId) {
        sent.statementId = statement.statementId
      }
    })
  } catch (error) {
    console.warn(error)
    isDirty.value = true
    const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined
    showErrorMessage(typeof message === 'string' ? message : t('admin.guide_saveFailed'))
  } finally {
    isSaving.value = false
  }
  if (isSaveQueued) {
    isSaveQueued = false
    await save()
  }
}
const scheduleSave = debounce(save, SAVE_DELAY_MS)

watch(
  [blocks, statements],
  () => {
    if (isApplyingLoad) {
      return
    }
    isDirty.value = true
    scheduleSave()
  },
  { deep: true },
)

const addBlock = (type: GuideBlockType) => {
  if (type === GuideBlockType.Image) {
    // A picture block starts with its upload and both alternative texts.
    isImageDialogOpen.value = true
    return
  }
  blocks.value.push(type === GuideBlockType.List ? { type, items: [{}] } : { type, text: {} })
}

const addImageBlock = (image: ITextImage) => {
  blocks.value.push({ type: GuideBlockType.Image, imageId: image.imageId, alt: { ...image.alt } })
}

const addStatement = () => {
  statements.value.push({ text: {} })
}

const move = <T,>(list: T[], index: number, direction: -1 | 1) => {
  const target = index + direction
  if (target < 0 || target >= list.length) {
    return
  }
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
}

const languageName = (value?: string) => (value === 'en' ? t('admin.guide_english') : t('admin.guide_german'))

const placeOf = (problem: IGuideProblem) => {
  if (problem.statement) {
    return t('admin.guide_statementNumber', { number: problem.statement })
  }
  if (problem.item) {
    return t('admin.guide_blockItem', { block: problem.block, item: problem.item })
  }
  return t('admin.guide_blockNumber', { block: problem.block })
}

const problemText = (problem: IGuideProblem): string => {
  switch (problem.code) {
    case GuideProblemCode.NothingToRelease:
      return t('admin.guide_problemNothingToRelease')
    case GuideProblemCode.EmptyBlock:
    case GuideProblemCode.EmptyStatement:
      return t('admin.guide_problemEmpty', { place: placeOf(problem) })
    case GuideProblemCode.MissingAltText:
      return t('admin.guide_problemMissingAlt', {
        place: placeOf(problem),
        language: languageName(problem.language),
      })
    case GuideProblemCode.MissingLanguage:
      // An error for a statement (researchers confirm it in their own language), a warning in the guide.
      return t(
        problem.level === 'ERROR' ? 'admin.guide_problemStatementLanguage' : 'admin.guide_problemMissingLanguage',
        { place: placeOf(problem), language: languageName(problem.language) },
      )
    default:
      return problem.code
  }
}

const release = async () => {
  if (!canRelease.value) {
    return
  }
  try {
    await ElMessageBox.confirm(
      t('admin.guide_releaseConfirm', { version: nextVersion.value }),
      t('admin.guide_release', { version: nextVersion.value }),
      { type: 'warning', confirmButtonText: t('general.confirm'), cancelButtonText: t('general.cancel') },
    )
  } catch {
    return
  }
  isReleasing.value = true
  try {
    const result = await service.release()
    showSuccessMessage(t('admin.guide_released', { version: result.version }))
  } catch (error) {
    console.warn(error)
    showErrorMessage(t(httpStatus(error) === 409 ? 'admin.guide_releaseConflict' : 'admin.guide_releaseFailed'))
  } finally {
    isReleasing.value = false
  }
  await load()
}

const discard = async () => {
  try {
    await ElMessageBox.confirm(t('admin.guide_discardConfirm'), t('admin.guide_discardDraft'), {
      type: 'warning',
      confirmButtonText: t('admin.guide_discardDraft'),
      cancelButtonText: t('general.cancel'),
    })
  } catch {
    return
  }
  scheduleSave.cancel()
  isSaveQueued = false
  // A save still on its way would create the draft again after the delete.
  await runningSave
  try {
    await service.discardDraft()
    showSuccessMessage(t('admin.guide_discarded'))
  } catch (error) {
    console.warn(error)
    if (httpStatus(error) !== 404) {
      showErrorMessage(t('admin.guide_discardFailed'))
    }
  }
  await load()
}

onMounted(load)
// A change typed just before leaving is still saved.
onBeforeUnmount(() => scheduleSave.flush())
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-guide {
  .title {
    font-size: 32px;
    margin: 0;
  }

  .muted {
    color: $gray-800;
  }

  .small {
    font-size: 13px;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }

  &__state {
    display: flex;
    gap: 8px;
  }

  &__toolbar {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
  }

  &__save-state {
    flex: 1;
  }

  &__problems {
    margin-bottom: 12px;

    ul {
      margin: 4px 0 0;
      padding-left: 18px;
    }
  }

  &__item {
    padding: 12px 16px;
    margin-bottom: 12px;
    border: 1px solid $gray-500;
    border-radius: 6px;
  }

  &__item-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  &__image {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__image-preview {
    max-width: 320px;
    margin-bottom: 4px;
  }

  &__image-label {
    font-size: 13px;
  }

  &__list-item {
    display: flex;
    gap: 8px;
    margin-bottom: 6px;
  }

  &__add {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  &__preview {
    max-width: 820px;
    padding: 20px 24px;
    border: 1px solid $gray-500;
    border-radius: 6px;
  }

  &__preview-statement {
    display: flex;
    gap: 10px;
    align-items: flex-start;

    .fdpg-formatted-text {
      padding-top: 6px;
    }
  }
}
</style>
