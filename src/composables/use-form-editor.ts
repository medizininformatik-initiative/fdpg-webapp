import { ConfigReleaseService } from '@/services/config-release/config-release.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigRelease } from '@/types/config-release.types'
import type { IDataSourceConfig, ILocalizedText } from '@/types/data-source-config.types'
import type {
  IBasicField,
  IBasicFieldSetting,
  IFormDefinition,
  IFormElement,
  IFormValidationResult,
} from '@/types/form-definition.types'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import { httpStatus } from '@/utils/data-source-key.util'
import { adoptTypeOfUse, draftBody, normalizeBasicRows, snapshotForSave, takeOverIds } from '@/utils/form-editor.util'
import { cloneDeep, debounce } from 'lodash-es'
import { computed, nextTick, ref, watch } from 'vue'

/** How long the editor waits after the last change before it saves the draft. */
export const SAVE_DELAY_MS = 1000

/** What the canvas shows (FDPG-13): the draft, else the version waiting for release, else the live version. */
export type FormEditorView = 'draft' | 'pending' | 'live' | 'none'

export class FormEditorSaveError extends Error {}

/**
 * The state of the form editor (`/ds/form`, FDPG-13) for the data source chosen on `/ds`: the draft and its
 * autosave, the version waiting for Admin, the live version, "Check for problems" and "Request release".
 * Everything goes through FDPG-7's form-definition routes and FDPG-60's release requests; the editor writes
 * no release state itself.
 */
export const useFormEditor = () => {
  const dataSources = new DataSourceConfigService()
  const forms = new FormDefinitionService()
  const releases = new ConfigReleaseService()

  const isLoading = ref(false)
  const loadFailed = ref(false)
  const isSaving = ref(false)
  const isDirty = ref(false)
  const saveFailed = ref(false)

  const key = ref<string>()
  const dataSource = ref<IDataSourceConfig>()
  const catalogue = ref<IBasicField[]>([])
  const draft = ref<IFormDefinition>()
  const live = ref<IFormDefinition>()
  const pending = ref<IFormDefinition>()
  const pendingRequest = ref<IConfigRelease>()
  /** Admin's reason when the open draft is a version Admin sent back. */
  const sentBackRequest = ref<IConfigRelease>()
  const problems = ref<IFormValidationResult>()

  /** The draft as the DataSourceAdmin edits it; saved after each change. */
  const basicRows = ref<IBasicFieldSetting[]>([])
  const elements = ref<IFormElement[]>([])
  /** While true, the deep watcher does not count a change as the DataSourceAdmin's: a load, or the ids of a save. */
  let isApplying = false
  let isTakingOverIds = false

  const view = computed<FormEditorView>(() => {
    if (draft.value) {
      return 'draft'
    }
    if (pending.value) {
      return 'pending'
    }
    return live.value ? 'live' : 'none'
  })
  const readOnly = computed(() => view.value !== 'draft')
  /** Changes the API has not stored yet: waiting for the autosave, being saved, or a save that failed. */
  const hasUnsavedChanges = computed(() => !readOnly.value && (isDirty.value || isSaving.value))
  /** What the canvas shows when it is read only. */
  const shown = computed(() => draft.value ?? pending.value ?? live.value)
  const shownBasicRows = computed(() =>
    readOnly.value ? normalizeBasicRows(catalogue.value, shown.value?.basicFields ?? []) : basicRows.value,
  )
  const shownElements = computed(() => (readOnly.value ? (shown.value?.elements ?? []) : elements.value))
  /** Field ids researchers saw in a released version: those are retired, never removed (FDPG-9). */
  const releasedFieldIds = computed(() => new Set((live.value?.elements ?? []).map((element) => element.fieldId)))
  /** The number the next release gives, as far as the editor can tell: releases are numbered by Admin (FDPG-60). */
  const nextVersion = computed(() => {
    if (pendingRequest.value?.nextVersion) {
      return draft.value ? pendingRequest.value.nextVersion + 1 : pendingRequest.value.nextVersion
    }
    return (live.value?.version ?? 0) + 1
  })

  const applyDraft = async (loaded: IFormDefinition | undefined) => {
    isApplying = true
    draft.value = loaded
    basicRows.value = loaded ? normalizeBasicRows(catalogue.value, loaded.basicFields) : []
    elements.value = loaded ? cloneDeep(loaded.elements) : []
    isDirty.value = false
    saveFailed.value = false
    // The deep watcher runs before the next tick ends; it must not count the load as a change.
    await nextTick()
    isApplying = false
  }

  const formRequests = (requests: IConfigRelease[]) =>
    requests.filter((request) => request.kind === ConfigReleaseKind.FormVersion)

  const load = async () => {
    isLoading.value = true
    loadFailed.value = false
    problems.value = undefined
    try {
      const mine = await dataSources.getMine()
      key.value = pickDataSourceKey(mine.map((item) => item.key))
      dataSource.value = mine.find((item) => item.key === key.value)
      // A key without a record: Admin has not created the data source yet, and the draft routes answer 404 (F1).
      if (!key.value || !dataSource.value?.shortName) {
        return
      }
      const [loadedCatalogue, loadedDraft, requests] = await Promise.all([
        forms.getBasicFields(),
        forms.getDraft(key.value).catch((error) => {
          if (httpStatus(error) === 404) {
            return undefined
          }
          throw error
        }),
        releases.getAll({ source: key.value }),
      ])
      catalogue.value = loadedCatalogue
      const ofForms = formRequests(requests)
      const newestFirst = (a: IConfigRelease, b: IConfigRelease) =>
        (b.decidedAt ?? b.requestedAt).localeCompare(a.decidedAt ?? a.requestedAt)
      pendingRequest.value = ofForms.find((request) => request.status === ConfigReleaseStatus.Pending)
      sentBackRequest.value = loadedDraft
        ? ofForms
            .filter(
              (request) => request.status === ConfigReleaseStatus.SentBack && request.targetId === loadedDraft._id,
            )
            .sort(newestFirst)[0]
        : undefined
      const liveVersion = Math.max(
        0,
        ...ofForms
          .filter((request) => request.status === ConfigReleaseStatus.Released)
          .map((request) => request.releasedVersion ?? 0),
      )
      const [loadedLive, loadedPending] = await Promise.all([
        liveVersion > 0 ? forms.getVersion(key.value, liveVersion) : Promise.resolve(undefined),
        pendingRequest.value
          ? releases.getOne(pendingRequest.value._id).then((detail) => detail.formVersion)
          : Promise.resolve(undefined),
      ])
      live.value = loadedLive
      pending.value = loadedPending
      await applyDraft(loadedDraft)
    } catch (error) {
      console.warn(error)
      loadFailed.value = true
    } finally {
      isLoading.value = false
    }
  }

  /** The save that runs now, with any save queued behind it; "Check" and "Request release" wait for it. */
  let runningSave: Promise<void> = Promise.resolve()
  let isSaveQueued = false

  const saveNow = async () => {
    if (!key.value || !draft.value) {
      return
    }
    isSaving.value = true
    isDirty.value = false
    // The objects as sent: the DataSourceAdmin may add, move or remove elements and options while the save runs.
    const sent = snapshotForSave(elements.value)
    try {
      // No page-3 settings: `/ds/variables` alone writes them, so a tab open since before their change cannot undo it.
      const body = draftBody(
        basicRows.value,
        sent.map(({ element }) => element),
      )
      const saved = await forms.saveDraft(key.value, body)
      // The new ids are the API's answer, not a change: they must not start another save. The flag is cleared
      // whatever happens, so a failure here cannot stop the autosave for good.
      isTakingOverIds = true
      try {
        takeOverIds(sent, saved.elements)
        // A draft saved before the API asked "Type of use" as a question gets the question with this save.
        adoptTypeOfUse(elements.value, saved.elements)
        draft.value = saved
        saveFailed.value = false
      } finally {
        await nextTick()
        isTakingOverIds = false
      }
    } catch (error) {
      console.warn(error)
      isDirty.value = true
      saveFailed.value = true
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

  /** Saves what is not saved yet and waits for it. Throws when the draft could not be saved. */
  const flush = async () => {
    scheduleSave.cancel()
    if (isDirty.value || isSaving.value) {
      await save()
      await runningSave
    }
    if (saveFailed.value) {
      throw new FormEditorSaveError('The draft could not be saved')
    }
  }

  watch(
    [basicRows, elements],
    () => {
      if (isApplying || isTakingOverIds || readOnly.value) {
        return
      }
      isDirty.value = true
      problems.value = undefined
      scheduleSave()
    },
    { deep: true },
  )

  /**
   * "Start building version 1" (nothing released) or "Start a draft", which copies the live version with its
   * field ids, so answers of the earlier version keep pointing at the same questions (FDPG-7).
   */
  const startDraft = async () => {
    if (!key.value) {
      return
    }
    const from = live.value
    const started = await forms.saveDraft(
      key.value,
      from ? draftBody(from.basicFields, from.elements, from.variables) : { basicFields: [], elements: [] },
    )
    problems.value = undefined
    await applyDraft(started)
  }

  /** "Check for problems": the API's check of the saved draft. Errors block "Request release"; warnings do not. */
  const check = async () => {
    if (!key.value) {
      return undefined
    }
    await flush()
    problems.value = await forms.validateDraft(key.value)
    return problems.value
  }

  /** "Send to Admin": the draft becomes the version that waits for Admin's release (FDPG-60). */
  const requestRelease = async (changeNote: ILocalizedText) => {
    if (!key.value) {
      return
    }
    await flush()
    await forms.requestRelease(key.value, { de: changeNote.de?.trim(), en: changeNote.en?.trim() })
    await load()
  }

  /** Saves what is left, without waiting, when the page closes. */
  const leave = () => {
    scheduleSave.flush()
  }

  return {
    isLoading,
    loadFailed,
    isSaving,
    isDirty,
    saveFailed,
    key,
    dataSource,
    catalogue,
    draft,
    live,
    pending,
    pendingRequest,
    sentBackRequest,
    problems,
    basicRows,
    elements,
    view,
    readOnly,
    hasUnsavedChanges,
    shownBasicRows,
    shownElements,
    releasedFieldIds,
    nextVersion,
    load,
    flush,
    startDraft,
    check,
    requestRelease,
    leave,
  }
}
