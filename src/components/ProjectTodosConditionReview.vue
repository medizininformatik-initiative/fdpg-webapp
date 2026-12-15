<template>
  <div class="condition-review-sections">
    <section class="section contract-conditions">
      <template v-if="uacCondition.uploadId">
        <div class="contract-condition-row">
          {{ $t('proposal.reviewUacConditionFile') }}
        </div>

        <div class="contract-condition-row">
          <div
            role="button"
            class="condition-text cursor-pointer"
            :data-testId="'button__condition-download__' + uacCondition.location"
            tabindex="0"
            @click="handleDownload(uacCondition.uploadId)"
            @keydown.enter="handleDownload(uacCondition.uploadId)"
          >
            {{ locationLookUpMapRef[uacCondition.location]?.display }}:
            {{ getFileName(uacCondition.uploadId) }}
          </div>
        </div>
      </template>

      <div class="contract-condition-row">
        <div class="condition-text-area">
          <FdpgTextEditor
            v-model="uacCondition.conditionReasoning"
            :placeholder="$t('proposal.acceptReasonPlaceholder')"
            :rows="2"
            :disabled="mode === 'readonly'"
          ></FdpgTextEditor>
        </div>
      </div>
    </section>

    <section
      v-if="components.length > 0"
      class="section contract-conditions"
      data-testId="project-components-checklist"
    >
      <h3 class="no-padding">{{ t('proposal.projectComponents') }}</h3>
      <p>{{ t('proposal.projectComponentsSelectDescription') }}</p>
      <el-checkbox-group v-model="selectedIds" class="contract-condition-row project-components-checklist">
        <div v-for="component in components" :key="component._id" class="project-component-row">
          <FdpgCheckbox :value="component._id as string" :disabled="areComponentsLocked || component.crossedOut">
            <template v-if="component.crossedOut">
              <s>{{ component.name }}</s>
              <span class="visually-hidden"> ({{ t('proposal.projectComponentsCrossedOutLabel') }})</span>
            </template>
            <template v-else>{{ component.name }}</template>
          </FdpgCheckbox>
          <div
            v-if="selectedIds.includes(component._id as string)"
            class="project-component-amount"
            :data-testId="'project-component-amount__' + component._id"
          >
            <FdpgLabel required html-for="proposal.projectComponentDataAmount" />
            <FdpgNumberInput
              v-model="amounts[component._id as string]"
              placeholder="proposal.acceptContractDataVolumePlaceholder"
              :data-testId="'input__projectComponentDataAmount__' + component._id"
              :readonly="areComponentsLocked"
            />
            <p
              v-if="getAmountError(component._id as string)"
              class="project-component-amount-error"
              :data-testId="'error__projectComponentDataAmount__' + component._id"
            >
              {{ getAmountError(component._id as string) }}
            </p>
          </div>
        </div>
      </el-checkbox-group>
      <template v-if="autoSaveComponents && mode === 'full'">
        <p class="contract-condition-row project-components-hint" data-testId="project-components-auto-save-hint">
          {{ t('proposal.projectComponentsAutoSaveHint') }}
        </p>
        <p
          v-if="saveStatus"
          class="contract-condition-row project-components-save-state"
          :class="{ 'project-components-save-state--not-saved': saveStatus.isNotSaved }"
          role="status"
          data-testId="project-components-save-state"
        >
          {{ saveStatus.text }}
        </p>
      </template>
    </section>

    <section class="section contract-conditions">
      <h3 class="no-padding">{{ $t('proposal.specifyTheAmountOfData') }}</h3>
      <p>{{ $t('proposal.asADataProviderYouMustSpecifyAQuantity') }}</p>
      <el-form ref="formRef" class="contract-condition-row" :model="form" :rules="rules" @validate="onValidate">
        <FdpgFormItem prop="dataVolume">
          <FdpgLabel required html-for="proposal.dataVolume" />
          <FdpgNumberInput
            v-model="form.dataVolume"
            placeholder="proposal.acceptContractDataVolumePlaceholder"
            data-testId="input__dataVolume"
            :readonly="mode === 'readonly'"
          />
        </FdpgFormItem>
      </el-form>
    </section>
  </div>
</template>

<script setup lang="ts">
import useDownload from '@/composables/use-download'
import useNotifications from '@/composables/use-notifications'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IConditionalApproval, IProjectComponentDataAmount } from '@/types/proposal.types'
import {
  CONDITION_ANSWER_SENT_KEY,
  CONDITION_ANSWER_SETTLE_KEY,
  type ConditionAnswerHooks,
  type ConditionReviewMode,
} from '@/types/diz-condition-approval.types'
import { BadRequestError } from '@/types/bad-request-error.enum'
import axios from 'axios'
import { computed, inject, onBeforeUnmount, onMounted, reactive, ref, watch, type PropType, type Ref } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import FdpgTextEditor from './FdpgTextEditor.vue'
import FdpgCheckbox from './FdpgCheckbox.vue'
import { useI18n } from 'vue-i18n'
import { useLocationStore } from '@/stores/locations/location.store'
import { useAuthStore } from '@/stores/auth/auth.store'
import { Role } from '@/types/oidc.types'
import type { ILocation } from '@/types/location.types'

const props = defineProps({
  uacCondition: {
    type: Object as PropType<IConditionalApproval>,
    required: true,
  },
  // full: the whole answer is editable. readonly: nothing is editable.
  mode: {
    type: String as PropType<ConditionReviewMode>,
    default: 'full',
  },
  // The location already has a positive answer that FDPG has not declined: its ticks and their numbers save
  // themselves through PUT /proposals/:id/location-project-components (FDPG-48 follow-up, decision D6).
  autoSaveComponents: {
    type: Boolean,
    default: false,
  },
  isDraft: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits<{
  disableButton: [payload: { value: boolean; button: 'positive' | 'negative' }]
}>()

const { params } = useRoute()
const proposalId = computed(() => params.id as string)
const { showErrorMessage } = useNotifications()
// Set by the page once the answer was sent with the step's buttons; leaving the page then needs no warning
const isAnswerSent = inject(CONDITION_ANSWER_SENT_KEY, ref(false))
const proposalStore = useProposalStore()
const authStore = useAuthStore()

const locationStore = useLocationStore()
const locationLookUpMapRef: Ref<Record<string, ILocation>> = ref({})

const { t } = useI18n()
const requiredValidation = {
  required: true,
  trigger: ['change', 'blur'],
  message: t('general.requiredField'),
}

const requiredDataVolume = (_rule: any, value: any, callback: any) => {
  if (!value) {
    return callback(new Error(t('general.requiredField')))
  }
  setTimeout(() => {
    if (!Number.isInteger(value)) {
      callback(new Error(t('general.requiredField')))
    } else {
      if (value <= 0) {
        callback(new Error(t('general.requiredField')))
      } else {
        callback()
      }
    }
  }, 1000)
}

const form = reactive({
  dataVolume: props.uacCondition.dataAmount,
})

const rules = ref<Record<string, any>>({
  dataVolume: [requiredValidation, { validator: requiredDataVolume, trigger: 'blur' }],
})

// Project components (FDPG-48). Entries without an id are the list derived before LOCATION_CHECK.
const components = computed(() =>
  (proposalStore.currentProposal?.projectComponents ?? []).filter((entry) => !!entry._id),
)
const activeComponentIds = computed(
  () => new Set(components.value.filter((entry) => !entry.crossedOut).map((entry) => entry._id as string)),
)

const getInitialSelection = (): string[] => {
  const listIds = new Set(components.value.map((entry) => entry._id))
  const storedIds = (props.uacCondition.projectComponentIds ?? []).filter((id) => listIds.has(id))
  if (storedIds.length > 0) {
    return storedIds
  }
  // A single entry is ticked by default
  const [onlyActiveId, ...otherActiveIds] = [...activeComponentIds.value]
  return props.mode !== 'readonly' && onlyActiveId && otherActiveIds.length === 0 ? [onlyActiveId] : []
}

// Stored numbers per ticked entry. An answer with ticks but without numbers (given before the numbers existed)
// starts with empty inputs.
const getInitialAmounts = (): Record<string, number | undefined> =>
  Object.fromEntries(
    (props.uacCondition.projectComponentDataAmounts ?? []).map((entry) => [entry.projectComponentId, entry.dataAmount]),
  )

const selectedIds = ref<string[]>(getInitialSelection())
const amounts = ref<Record<string, number | undefined>>(getInitialAmounts())

// The total that each number must not exceed (decision D1): the data volume entered below.
const total = computed<number | undefined>(() => form.dataVolume ?? undefined)

const isAmountValid = (id: string): boolean => {
  const amount = amounts.value[id]
  return (
    typeof amount === 'number' &&
    Number.isInteger(amount) &&
    amount >= 1 &&
    (typeof total.value !== 'number' || amount <= total.value)
  )
}

const getAmountError = (id: string): string | undefined => {
  const amount = amounts.value[id]
  if (amount === undefined || amount === null) {
    return undefined
  }
  if (!Number.isInteger(amount) || amount < 1) {
    return t('general.requiredField')
  }
  if (typeof total.value === 'number' && amount > total.value) {
    return t('proposal.projectComponentDataAmountAboveTotal')
  }
  return undefined
}

// The ticked entries in the order of the list, each with its number
const selectedEntries = computed<IProjectComponentDataAmount[]>(() =>
  components.value
    .map((entry) => entry._id as string)
    .filter((id) => selectedIds.value.includes(id))
    .map((id) => ({ projectComponentId: id, dataAmount: amounts.value[id] as number })),
)

// An approval needs a tick on an entry that is not crossed out, unless there is no such entry.
const hasRequiredTicks = computed(
  () => activeComponentIds.value.size === 0 || selectedIds.value.some((id) => activeComponentIds.value.has(id)),
)

const initialDataAmount = props.uacCondition.dataAmount
const isDataAmountValid = ref<boolean>(typeof initialDataAmount === 'number' && initialDataAmount >= 0)

// Every ticked entry has a valid number
const hasValidAmounts = computed(() => selectedEntries.value.every((entry) => isAmountValid(entry.projectComponentId)))
const isComponentAnswerValid = computed(() => hasRequiredTicks.value && hasValidAmounts.value)

const emitPositiveButtonState = () => {
  emit('disableButton', { value: !(isDataAmountValid.value && isComponentAnswerValid.value), button: 'positive' })
}

// A reloaded proposal (for example after "changed in the meantime") hands in a new condition object while this
// component stays mounted. Start again from that object's stored answer, so refused ticks are not sent again.
// Synchronous, so that the hand-over below cannot write the old selection into the new object first.
watch(
  () => props.uacCondition,
  () => {
    cancelScheduledSave()
    selectedIds.value = getInitialSelection()
    amounts.value = getInitialAmounts()
    storedEntriesKey.value = getEntriesKey(props.uacCondition.projectComponentDataAmounts ?? [])
    storedTotal.value = props.uacCondition.dataAmount ?? undefined
    takeInitialAnswer()
  },
  { flush: 'sync' },
)

// Unticking an entry removes its number; ticking it again starts with an empty input.
watch(
  () => [...selectedIds.value],
  (ids) => {
    amounts.value = Object.fromEntries(Object.entries(amounts.value).filter(([id]) => ids.includes(id)))
  },
)

// The step's action reads the selection and the numbers from the condition, as it reads the data amount (onValidate).
watch(
  [selectedEntries, () => props.uacCondition],
  () => {
    /* eslint-disable vue/no-mutating-props -- same hand-over as dataAmount; the parent sends the condition object */
    props.uacCondition.projectComponentIds = selectedEntries.value.map((entry) => entry.projectComponentId)
    props.uacCondition.projectComponentDataAmounts = selectedEntries.value.map((entry) => ({ ...entry }))
    /* eslint-enable vue/no-mutating-props */
  },
  { immediate: true },
)
watch(isComponentAnswerValid, emitPositiveButtonState)

// Decision D6: once the location has a positive answer, its ticks and numbers save themselves 1 s after the last
// change, when every ticked entry has a valid number. The condition text and the total still go with the ✓ button.
const AUTO_SAVE_DELAY_MS = 1000
const saveState = ref<'idle' | 'saving' | 'saved'>('idle')
const getEntriesKey = (entries: IProjectComponentDataAmount[]) =>
  entries.map((entry) => `${entry.projectComponentId}:${entry.dataAmount}`).join()
// What the API holds for this location, to send nothing when the screen shows the stored state
const storedEntriesKey = ref(getEntriesKey(props.uacCondition.projectComponentDataAmounts ?? []))
let saveTimer: ReturnType<typeof setTimeout> | undefined
// The running saves: one request at a time, and a change made during a request is sent after it
let saveLoop: Promise<void> | undefined
let isSaveQueued = false
let isUnmounted = false
// True from the click on ✓ until it fails: the components cannot be changed and nothing is auto-saved, because ✓
// sends them itself
const isAnswerSending = ref(false)
const areComponentsLocked = computed(() => props.mode === 'readonly' || isAnswerSending.value)

const isAutoSaveActive = computed(() => props.autoSaveComponents && props.mode === 'full')
const hasUnsavedComponents = computed(
  () => isAutoSaveActive.value && getEntriesKey(selectedEntries.value) !== storedEntriesKey.value,
)

// The API checks each number against the stored total, which an unsent change of the total does not move.
// (The hand-over in onValidate writes the entered total into the condition object, so keep the stored one here.)
const storedTotal = ref<number | undefined>(props.uacCondition.dataAmount ?? undefined)
const isWithinStoredTotal = computed(() =>
  selectedEntries.value.every(
    (entry) => typeof storedTotal.value !== 'number' || entry.dataAmount <= storedTotal.value,
  ),
)
const canAutoSave = computed(() => isComponentAnswerValid.value && isWithinStoredTotal.value)

// Why a change on screen cannot save yet; the status line says so instead of "Saved"
const notSavedReasonKey = computed<string | undefined>(() => {
  if (!hasUnsavedComponents.value) {
    return undefined
  }
  if (!hasRequiredTicks.value) {
    return 'proposal.projectComponentsNotSavedNoTick'
  }
  if (!hasValidAmounts.value) {
    return 'proposal.projectComponentsNotSavedNumber'
  }
  if (!isWithinStoredTotal.value) {
    return 'proposal.projectComponentsNotSavedAboveTotal'
  }
  return undefined
})

const saveStatus = computed<{ text: string; isNotSaved: boolean } | undefined>(() => {
  if (saveState.value === 'saving') {
    return { text: t('proposal.projectComponentsSaving'), isNotSaved: false }
  }
  if (notSavedReasonKey.value) {
    return { text: t(notSavedReasonKey.value), isNotSaved: true }
  }
  if (saveState.value === 'saved' && !hasUnsavedComponents.value) {
    return { text: t('proposal.projectComponentsSaved'), isNotSaved: false }
  }
  return undefined
})

const hasErrorCode = (error: unknown, code: BadRequestError): boolean =>
  axios.isAxiosError(error) &&
  (error.response?.data?.errors ?? []).some((apiError: { code?: string }) => apiError.code === code)

// The same mapping as the ✓ route (section 5.3), then the stored state is loaded again
const showAutoSaveError = async (error: unknown) => {
  if (hasErrorCode(error, BadRequestError.ProjectComponentSelectionInvalid)) {
    showErrorMessage(t('proposal.projectComponentsChangedMeanwhile'))
  } else if (axios.isAxiosError(error) && error.response?.status === 403) {
    showErrorMessage(t('proposal.componentAnswerNotChangeable'))
  } else {
    showErrorMessage(t('general.failedSubmit'))
  }
  if (isUnmounted) {
    return
  }
  try {
    await proposalStore.setCurrentProposal(proposalId.value)
  } catch {
    // A failed reload (for example, the network is down) keeps the screen; the message above is shown. The save loop
    // must not fail, or leaving the page and ✓ would stop working.
  }
}

// Sends the entries on screen once, if they can be saved and differ from the stored ones
const saveOnce = async () => {
  const entries = selectedEntries.value.map((entry) => ({ ...entry }))
  const entriesKey = getEntriesKey(entries)
  if (!canAutoSave.value || entriesKey === storedEntriesKey.value) {
    return
  }
  saveState.value = 'saving'
  try {
    await proposalStore.setLocationProjectComponents(proposalId.value, entries)
    storedEntriesKey.value = entriesKey
    // "Saved" only when the screen still shows what was sent; a later change is sent next
    saveState.value = getEntriesKey(selectedEntries.value) === entriesKey ? 'saved' : 'idle'
  } catch (error) {
    saveState.value = 'idle'
    isSaveQueued = false
    await showAutoSaveError(error)
  }
}

// Resolves once every save, including one queued during a running request, has finished
const saveComponentsNow = (): Promise<void> => {
  if (saveLoop) {
    isSaveQueued = true
    return saveLoop
  }
  saveLoop = (async () => {
    try {
      do {
        isSaveQueued = false
        await saveOnce()
      } while (isSaveQueued)
    } finally {
      saveLoop = undefined
    }
  })()
  return saveLoop
}

const cancelScheduledSave = () => {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = undefined
  }
}

// Sends a change that is still waiting for its delay and waits for every running save, for example when the
// page is left
const settleSaves = async () => {
  if (saveTimer) {
    cancelScheduledSave()
    await saveComponentsNow()
  } else if (saveLoop) {
    await saveLoop
  }
}

// Called by the page before ✓ or ✗ sends the answer, so the two routes never run at the same time. ✓ sends the
// components with the answer, so a change waiting for its delay or queued behind a running save is not sent
// separately (no extra history entry), and no change can be made until ✓ has finished. ✓ then sends the components
// as they are after the settle. Before ✗ a waiting change is sent, because the user may still cancel the decline.
const settleBeforeAnswer = async (isAccept: boolean): Promise<IProjectComponentDataAmount[] | undefined> => {
  if (!isAccept) {
    await settleSaves()
    return undefined
  }
  isAnswerSending.value = true
  cancelScheduledSave()
  isSaveQueued = false
  if (saveLoop) {
    await saveLoop
  }
  return selectedEntries.value.map((entry) => ({ ...entry }))
}

// ✓ did not send the answer. After an error that reloads the page, the screen shows the stored state again. After
// any other error, a component change that ✓ was to carry is saved again, or the status line says why it cannot be.
const answerFailed = () => {
  isAnswerSending.value = false
  if (!isUnmounted && hasUnsavedComponents.value && canAutoSave.value) {
    void saveComponentsNow()
  }
}

const registerConditionAnswerHooks = inject(CONDITION_ANSWER_SETTLE_KEY, undefined)
const conditionAnswerHooks: ConditionAnswerHooks = { settleBeforeAnswer, answerFailed }
registerConditionAnswerHooks?.(conditionAnswerHooks)

watch(
  () => getEntriesKey(selectedEntries.value),
  (entriesKey) => {
    if (!isAutoSaveActive.value || isAnswerSending.value) {
      return
    }
    cancelScheduledSave()
    // While a request runs, the stored key is not yet the one being sent, so every change schedules a save; the
    // save then compares with the key the request stored.
    if (!saveLoop) {
      saveState.value = 'idle'
      if (entriesKey === storedEntriesKey.value) {
        return
      }
    }
    if (canAutoSave.value) {
      saveTimer = setTimeout(() => {
        saveTimer = undefined
        void saveComponentsNow()
      }, AUTO_SAVE_DELAY_MS)
    }
  },
)

// First answer (no positive answer yet): warn before the page is left with an unsent change.
const initialAnswer = ref({ text: '', total: undefined as number | undefined, entriesKey: '' })
const takeInitialAnswer = () => {
  initialAnswer.value = {
    text: props.uacCondition.conditionReasoning ?? '',
    total: props.uacCondition.dataAmount ?? undefined,
    entriesKey: getEntriesKey(selectedEntries.value),
  }
}
takeInitialAnswer()

const hasUnsentFirstAnswer = computed(
  () =>
    props.mode === 'full' &&
    !props.autoSaveComponents &&
    !isAnswerSent.value &&
    ((props.uacCondition.conditionReasoning ?? '') !== initialAnswer.value.text ||
      (form.dataVolume ?? undefined) !== initialAnswer.value.total ||
      getEntriesKey(selectedEntries.value) !== initialAnswer.value.entriesKey),
)

onBeforeRouteLeave(async () => {
  // The header's role switch changes the role before it leaves the page, so this step is already gone and the API
  // would refuse the save. Staying would leave the page under the wrong role, so the switch goes ahead (known
  // limitation, spec section 5.6).
  if (isAnswerSent.value || authStore.singleKnownRole !== Role.DizMember) {
    cancelScheduledSave()
    return true
  }
  await settleSaves()
  if (hasUnsentFirstAnswer.value) {
    return window.confirm(t('proposal.unsentAnswerLeaveConfirm'))
  }
  // With auto-save: a component change that could not be saved (see the status line)
  if (hasUnsavedComponents.value) {
    return window.confirm(t('proposal.projectComponentsNotSavedLeaveConfirm'))
  }
  return true
})

// Closing the tab cannot wait for a request, so the browser asks while a save is waiting or running
const onBeforeUnload = (event: BeforeUnloadEvent) => {
  const hasPendingSave = !!saveTimer || !!saveLoop
  if (hasPendingSave) {
    void settleSaves()
  }
  if (hasUnsentFirstAnswer.value || hasPendingSave || hasUnsavedComponents.value) {
    event.preventDefault()
    event.returnValue = ''
  }
}

const isValidToSubmit = ref<boolean>(false)
const onValidate = (_field, value) => {
  isValidToSubmit.value = value

  if (value) {
    props.uacCondition.dataAmount = form.dataVolume
    isDataAmountValid.value = true

    emitPositiveButtonState()
  }
}

const { downloadFile } = useDownload(proposalId, showErrorMessage)
const handleDownload = async (id: string) => {
  if (proposalId.value) {
    await downloadFile(id)
  }
}

const getFileName = (uploadId?: string) => {
  const uploads = proposalStore.currentProposal?.uploads ?? []

  return uploads.find((upload: any) => upload._id === uploadId)?.fileName ?? ''
}

onMounted(async () => {
  emitPositiveButtonState()
  emit('disableButton', { value: props.mode !== 'full' || !props.isDraft, button: 'negative' })
  window.addEventListener('beforeunload', onBeforeUnload)

  const lm = await locationStore.getLocationLookupMap()
  locationLookUpMapRef.value = lm
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  isUnmounted = true
  registerConditionAnswerHooks?.(undefined)
  // A change still waiting for its delay is sent now, but only under the DIZ role: the API refuses it from any other.
  if (authStore.singleKnownRole === Role.DizMember) {
    void settleSaves()
  } else {
    cancelScheduledSave()
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.condition-review-sections {
  display: flex;
  flex-direction: column;
  gap: 2em;

  .section {
    margin: unset;
  }
}

.project-components-checklist {
  flex-direction: column;
  justify-content: flex-start;

  .project-component-row {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .project-component-amount {
    max-width: 24rem;
    padding-left: 1.75rem;
  }

  .project-component-amount-error {
    margin: 0.25rem 0 0;
    font-size: 14px;
    color: $error;
  }
}

.project-components-hint,
.project-components-save-state {
  justify-content: flex-start;
  margin: 0.5rem 0 0;
}

.project-components-save-state {
  font-weight: 600;
  color: $green;
}

.project-components-save-state--not-saved {
  color: $error;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.contract-conditions {
  margin-top: 1rem;
  padding: 0 0 1rem 0;

  h3 {
    padding: 1rem 0 0 1rem;
    display: flex;
    align-items: center;
    i {
      background-color: $gray-800;
      color: $white;
      border-radius: 50%;
      width: 2.2rem;
      height: 2.2rem;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      margin-right: 1rem;
    }
  }

  .no-padding {
    padding: unset;
  }

  .contract-condition-row {
    display: flex;
    justify-content: space-between;

    padding: 0 12px;
    line-height: 24px;

    .condition-text {
      font-size: 16px;
      color: $blue;
      font-weight: 600;
    }

    .cursor-pointer {
      cursor: pointer;
    }
    .condition-interaction {
      display: flex;
      align-items: center;
      gap: 2rem;
    }

    .condition-data-amount {
      display: flex;
      align-items: center;
      gap: 2rem;
      color: $green;
    }

    .condition-text-area {
      margin-top: 1rem;
      display: flex;
      flex-direction: column;
      width: 100%;
      justify-content: start;
      align-items: start;
      gap: 1rem;
    }
  }
}
</style>
