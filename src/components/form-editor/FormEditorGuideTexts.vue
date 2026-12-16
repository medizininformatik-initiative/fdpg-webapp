<template>
  <!-- FDPG-6: the data source's notes on the guide page (page 2) and its statements on the final check (page 9), drafted
       in its form editor like its other pages and released with the form version. The same blocks as Admin's shared
       guide (/admin/guide). Mounted once, so a switch between the two pages keeps what is not saved yet. -->
  <section class="guide-texts" :data-testid="`form-editor-guide-texts-${section}`">
    <div class="guide-texts__toolbar">
      <el-radio-group v-model="language" size="small" data-testid="form-editor-guide-texts-language">
        <el-radio-button value="de">{{ t('admin.guide_german') }}</el-radio-button>
        <el-radio-button value="en">{{ t('admin.guide_english') }}</el-radio-button>
      </el-radio-group>
      <span v-if="!readOnly" class="guide-texts__save-state" data-testid="form-editor-guide-texts-save-state">
        {{ saveStateText }}
      </span>
    </div>

    <template v-if="section === 'notes'">
      <p class="guide-texts__hint">{{ t('admin.formEditor_notesHint') }}</p>
      <template v-if="readOnly">
        <GuideContent v-if="notes.length" :blocks="notes" :language="language" :image-loader="loadImage" />
        <p v-else class="guide-texts__hint" data-testid="form-editor-no-notes">{{ t('admin.guide_noBlocks') }}</p>
      </template>
      <template v-else>
        <div
          v-for="(block, index) in notes"
          :key="keyOf(block)"
          class="guide-texts__item"
          :data-testid="`form-editor-note-${index + 1}`"
        >
          <div class="guide-texts__item-head">
            <strong>{{ index + 1 }}. {{ t(blockTypeKey(block.type)) }}</strong>
            <span>
              <el-button
                link
                :icon="ArrowUp"
                :disabled="index === 0"
                :aria-label="t('admin.guide_moveUp')"
                @click="move(notes, index, -1)"
              />
              <el-button
                link
                :icon="ArrowDown"
                :disabled="index === notes.length - 1"
                :aria-label="t('admin.guide_moveDown')"
                @click="move(notes, index, 1)"
              />
              <el-button
                link
                type="danger"
                :icon="Delete"
                :aria-label="t('admin.guide_remove')"
                @click="notes.splice(index, 1)"
              />
            </span>
          </div>
          <el-input
            v-if="block.type === GuideBlockType.Heading"
            v-model="textOf(block)[language]"
            :maxlength="LIMITS.plainText"
            :placeholder="t('admin.guide_headingPlaceholder')"
            :data-testid="`form-editor-note-${index + 1}-input`"
          />
          <template v-else-if="block.type === GuideBlockType.List">
            <div v-for="(item, itemIndex) in block.items" :key="itemIndex" class="guide-texts__list-item">
              <el-input
                v-model="item[language]"
                :maxlength="LIMITS.plainText"
                :placeholder="t('admin.guide_listItemPlaceholder')"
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
          <div v-else-if="block.type === GuideBlockType.Image" class="guide-texts__image">
            <FdpgTextImage
              v-if="block.imageId"
              class="guide-texts__image-preview"
              :image-id="block.imageId"
              :load="loadImage"
              :alt="altOf(block)[language] ?? ''"
            />
            <label class="guide-texts__image-label" :for="`form-editor-note-${index + 1}-alt`">
              {{ t('textImage.alt') }} ({{ language === 'en' ? t('admin.guide_english') : t('admin.guide_german') }})
            </label>
            <el-input
              :id="`form-editor-note-${index + 1}-alt`"
              v-model="altOf(block)[language]"
              :maxlength="TEXT_IMAGE_LIMITS.altText"
              show-word-limit
            />
          </div>
          <FdpgTextEditor
            v-else
            :key="`${keyOf(block)}-${language}`"
            v-model="textOf(block)[language]"
            :max-length="LIMITS.formattedText"
            :formats="TEXT_EDITOR_FORMATS"
          />
        </div>
        <p v-if="!notes.length" class="guide-texts__hint" data-testid="form-editor-no-notes">
          {{ t('admin.guide_noBlocks') }}
        </p>
        <div class="guide-texts__add">
          <el-button
            v-for="type in BLOCK_TYPES"
            :key="type"
            size="small"
            :disabled="notes.length >= LIMITS.blocks"
            :data-testid="`form-editor-add-note-${type.toLowerCase()}`"
            @click="addBlock(type)"
          >
            {{ t('admin.guide_add', { type: t(blockTypeKey(type)) }) }}
          </el-button>
        </div>
      </template>
    </template>

    <template v-else>
      <p class="guide-texts__hint">{{ t('admin.formEditor_statementsHint') }}</p>
      <div
        v-for="(statement, index) in statements"
        :key="keyOf(statement)"
        class="guide-texts__item"
        :data-testid="`form-editor-statement-${index + 1}`"
      >
        <div class="guide-texts__item-head">
          <strong>{{ t('admin.guide_statementNumber', { number: index + 1 }) }}</strong>
          <span v-if="!readOnly">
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
        <div
          v-if="readOnly"
          class="fdpg-formatted-text"
          v-html="localizedText(statement.text, language)"
        />
        <FdpgTextEditor
          v-else
          :key="`${keyOf(statement)}-${language}`"
          v-model="statement.text[language]"
          :max-length="LIMITS.statementText"
          :formats="TEXT_EDITOR_FORMATS"
          :data-testid="`form-editor-statement-${index + 1}-editor`"
        />
      </div>
      <p v-if="!statements.length" class="guide-texts__hint" data-testid="form-editor-no-statements">
        {{ t('admin.guide_noStatements') }}
      </p>
      <el-button
        v-if="!readOnly"
        size="small"
        :disabled="statements.length >= LIMITS.statements"
        data-testid="form-editor-add-statement"
        @click="statements.push({ text: {} })"
      >
        {{ t('admin.guide_addStatement') }}
      </el-button>
    </template>

    <TextImageDialog v-model="isImageDialogOpen" :upload="uploadImage" @added="addImageBlock" />
  </section>
</template>

<script setup lang="ts">
import FdpgTextEditor from '@/components/FdpgTextEditor.vue'
import GuideContent from '@/components/guide/GuideContent.vue'
import FdpgTextImage from '@/components/text-image/FdpgTextImage.vue'
import TextImageDialog from '@/components/text-image/TextImageDialog.vue'
import useNotifications from '@/composables/use-notifications'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { IFormDefinition } from '@/types/form-definition.types'
import { GuideBlockType, type IFinalCheckStatement, type IGuideBlock } from '@/types/guide.types'
import { TEXT_IMAGE_LIMITS, type ITextImage } from '@/types/text-image.types'
import { localizedText } from '@/utils/localized-text.util'
import { TEXT_EDITOR_FORMATS } from '@/utils/text-editor-formats.util'
import { ArrowDown, ArrowUp, Delete } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

type Language = 'de' | 'en'

const props = defineProps<{
  dataSourceKey: string
  /** The draft while it can be edited, else the version shown read only; empty when there is none. */
  form?: IFormDefinition
  readOnly: boolean
  /** Which page's texts show: the notes of page 2 or the statements of page 9. */
  section: 'notes' | 'statements'
}>()

/** The API's limits (`GUIDE_LIMITS` in fdpg-api), the same as the shared guide's. */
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
const SAVE_DELAY_MS = 1000

const { t, locale } = useI18n()
const { showErrorMessage } = useNotifications()
const service = new FormDefinitionService()

const language = ref<Language>(locale.value?.toLowerCase().startsWith('en') ? 'en' : 'de')
const notes = ref<IGuideBlock[]>([])
const statements = ref<IFinalCheckStatement[]>([])
const isDirty = ref(false)
const isSaving = ref(false)
const saveFailed = ref(false)
const isImageDialogOpen = ref(false)
let isApplying = false
let isSaveQueued = false

const saveStateText = computed(() => {
  if (saveFailed.value) {
    return t('admin.guide_saveFailed')
  }
  return isSaving.value || isDirty.value ? t('admin.guide_saving') : t('admin.guide_draftSaved')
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

const loadImage = (imageId: string) => service.getNotesImage(props.dataSourceKey, imageId)
const uploadImage = (file: File) => service.uploadNotesImage(props.dataSourceKey, file)

/** Takes over the stored texts: on the first view, after a reload, or when another version is shown. */
const apply = async (form: IFormDefinition | undefined) => {
  isApplying = true
  notes.value = (form?.notes ?? []).map(blockToSave)
  statements.value = (form?.statements ?? []).map((statement) => ({
    statementId: statement.statementId,
    text: { de: statement.text?.de, en: statement.text?.en },
  }))
  isDirty.value = false
  saveFailed.value = false
  // The deep watcher runs before the next tick ends; it must not count the load as a change.
  await nextTick()
  isApplying = false
}
// The editor replaces its draft after each save of the questions; only another draft or version is taken over, so
// what is typed here is never overwritten by an older copy.
watch(
  () => [props.form?._id, props.form?.state, props.readOnly] as const,
  () => apply(props.form),
  { immediate: true },
)

let runningSave: Promise<void> = Promise.resolve()
const saveNow = async () => {
  if (props.readOnly || !props.form) {
    return
  }
  isSaving.value = true
  isDirty.value = false
  // The statement objects as sent: new ones get their id from the API, in the order they were sent.
  const sentStatements = [...statements.value]
  try {
    const saved = await service.saveGuideTexts(props.dataSourceKey, {
      notes: notes.value.map(blockToSave),
      statements: sentStatements.map((statement) => ({
        statementId: statement.statementId,
        text: { de: statement.text.de, en: statement.text.en },
      })),
    })
    saved.statements?.forEach((statement, index) => {
      const sent = sentStatements[index]
      if (sent && !sent.statementId) {
        sent.statementId = statement.statementId
      }
    })
    saveFailed.value = false
  } catch (error) {
    console.warn(error)
    isDirty.value = true
    saveFailed.value = true
    showErrorMessage(t('admin.guide_saveFailed'))
  } finally {
    isSaving.value = false
  }
  if (isSaveQueued) {
    isSaveQueued = false
    await save()
  }
}
const save = async () => {
  if (isSaving.value) {
    isSaveQueued = true
    return runningSave
  }
  runningSave = saveNow()
  return runningSave
}
const scheduleSave = debounce(save, SAVE_DELAY_MS)

watch(
  [notes, statements],
  () => {
    if (isApplying || props.readOnly) {
      return
    }
    isDirty.value = true
    scheduleSave()
  },
  { deep: true },
)

/**
 * Saves what is not saved yet and waits for it, before "Check for problems" and "Request release". Throws when the
 * texts could not be saved.
 */
const flush = async () => {
  scheduleSave.cancel()
  if (isDirty.value || isSaving.value) {
    await save()
    await runningSave
  }
  if (saveFailed.value) {
    throw new Error('The notes and statements could not be saved')
  }
}

/** Changes not stored yet. */
const hasUnsavedChanges = computed(() => !props.readOnly && (isDirty.value || isSaving.value))

defineExpose({ flush, hasUnsavedChanges })

const addBlock = (type: GuideBlockType) => {
  if (type === GuideBlockType.Image) {
    // A picture block starts with its upload and both alternative texts.
    isImageDialogOpen.value = true
    return
  }
  notes.value.push(type === GuideBlockType.List ? { type, items: [{}] } : { type, text: {} })
}

const addImageBlock = (image: ITextImage) => {
  notes.value.push({ type: GuideBlockType.Image, imageId: image.imageId, alt: { ...image.alt } })
}

const move = <T,>(list: T[], index: number, direction: -1 | 1) => {
  const target = index + direction
  if (target < 0 || target >= list.length) {
    return
  }
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
}

onBeforeUnmount(() => {
  scheduleSave.flush()
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.guide-texts {
  &__toolbar {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 12px;
  }

  &__save-state {
    font-size: 13px;
    color: $gray-800;
  }

  &__hint {
    color: $gray-800;
    font-size: 13px;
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
}
</style>
