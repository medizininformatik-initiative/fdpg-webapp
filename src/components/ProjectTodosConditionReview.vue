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
            :disabled="mode !== 'full'"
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
          <FdpgCheckbox :value="component._id as string" :disabled="mode === 'readonly' || component.crossedOut">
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
              :readonly="mode === 'readonly'"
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
      <div v-if="mode === 'componentsOnly'" class="contract-condition-row project-components-save">
        <el-button
          type="primary"
          data-testId="button__saveProjectComponents"
          :disabled="!isComponentAnswerValid"
          @click="saveComponents"
        >
          {{ t('general.save') }}
        </el-button>
      </div>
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
            :readonly="mode !== 'full'"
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
import type { ConditionReviewMode } from '@/types/diz-condition-approval.types'
import { computed, onMounted, reactive, ref, watch, type PropType, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import FdpgTextEditor from './FdpgTextEditor.vue'
import FdpgCheckbox from './FdpgCheckbox.vue'
import { useI18n } from 'vue-i18n'
import { useLocationStore } from '@/stores/locations/location.store'
import type { ILocation } from '@/types/location.types'

const props = defineProps({
  uacCondition: {
    type: Object as PropType<IConditionalApproval>,
    required: true,
  },
  // full: the whole answer is editable. componentsOnly: only the ticks and their numbers, saved with the Save button.
  // readonly: nothing is editable.
  mode: {
    type: String as PropType<ConditionReviewMode>,
    default: 'full',
  },
  isDraft: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits<{
  disableButton: [payload: { value: boolean; button: 'positive' | 'negative' }]
  saveComponents: [entries: IProjectComponentDataAmount[]]
}>()

const { params } = useRoute()
const proposalId = computed(() => params.id as string)
const { showErrorMessage } = useNotifications()
const proposalStore = useProposalStore()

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
    selectedIds.value = getInitialSelection()
    amounts.value = getInitialAmounts()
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

const saveComponents = () => {
  if (isComponentAnswerValid.value) {
    emit(
      'saveComponents',
      selectedEntries.value.map((entry) => ({ ...entry })),
    )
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

  const lm = await locationStore.getLocationLookupMap()
  locationLookUpMapRef.value = lm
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

.project-components-save {
  justify-content: flex-start;
  margin-top: 1rem;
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
