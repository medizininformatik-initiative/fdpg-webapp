<template>
  <div class="check-proposal-card">
    <div class="check-proposal-card-header">
      <h3 class="check-proposal-card-title">
        <i
          :class="[projectTodo.icon ? projectTodo.icon : 'bi bi-search', { 'is-done': projectTodo.isDone }]"
          aria-hidden="true"
        />
        {{ projectTodo.title }}
      </h3>
      <div v-if="hasActions && !isConditionReadonly" class="check-proposal-card-actions">
        <el-button
          :disabled="isDisabled || negativeChildDisableButton"
          class="negative"
          :data-testId="projectTodo.testId + '__false'"
          @click="projectTodo.action(false)"
        >
          <i class="bi bi-x"></i>
        </el-button>
        <el-button
          :disabled="isDisabled || positiveChildDisableButton"
          class="positive"
          :data-testId="projectTodo.testId + '__true'"
          @click="
            projectTodo.action(
              true,
              uacCondition?.dataAmount,
              uacCondition?.conditionReasoning,
              uacCondition?.projectComponentDataAmounts,
            )
          "
        >
          <i class="bi bi-check2"></i>
        </el-button>
      </div>
    </div>
    <div class="check-proposal-card-content">
      {{ $t(projectTodo.description) }}
    </div>
    <p v-if="lockReasonKey" class="check-proposal-card-locked" data-testId="condition-answer-locked">
      {{ $t(lockReasonKey) }}
    </p>
    <div v-if="projectTodo.type === 'condition-check' && uacCondition">
      <ProjectTodosConditionReview
        :mode="conditionMode"
        :auto-save-components="!!projectTodo.autoSaveComponents"
        :uac-condition="uacCondition"
        @disableButton="onChildTriggeredDisableButton"
        :is-draft="!!projectTodo.additionalData?.isDraft"
      />
    </div>
    <div v-if="projectTodo.type === 'additional-location-information' && projectTodo.additionalInformation">
      <ProjectTodosAdditionalLocationInformation
        :is-disabled="isDisabled"
        :additional-information="projectTodo.additionalInformation"
        @submit="projectTodo.action"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ConditionReviewMode } from '@/types/diz-condition-approval.types'
import type { IProjectTodo } from '@/types/project-todo.interface'
import { computed, type PropType, ref } from 'vue'
import ProjectTodosConditionReview from './ProjectTodosConditionReview.vue'
import ProjectTodosAdditionalLocationInformation from './ProjectTodosAdditionalLocationInformation.vue'

const props = defineProps({
  projectTodo: {
    type: Object as PropType<IProjectTodo>,
    required: true,
  },
  hasActions: {
    type: Boolean,
    default: false,
  },
  isDisabled: {
    type: Boolean,
    default: false,
  },
})

const uacCondition = computed(() => props.projectTodo.condition)

// A disabled step (locked project or read-only step) shows the answer read-only, whatever mode the page chose.
const conditionMode = computed<ConditionReviewMode>(() =>
  props.isDisabled ? 'readonly' : (props.projectTodo.conditionMode ?? 'full'),
)

// A read-only answer has nothing to send, so the step shows no ✓ and ✕
const isConditionReadonly = computed(
  () => props.projectTodo.type === 'condition-check' && conditionMode.value === 'readonly',
)

// Why the answer is read-only, when the page names FDPG's acceptance or the signature as the reason
const lockReasonKey = computed(() => {
  if (!isConditionReadonly.value) {
    return undefined
  }
  switch (props.projectTodo.conditionLockReason) {
    case 'accepted':
      return 'proposal.answerLockedAccepted'
    case 'signed':
      return 'proposal.answerLockedSigned'
    default:
      return undefined
  }
})

const positiveChildDisableButton = ref<boolean>(props.isDisabled)
const negativeChildDisableButton = ref<boolean>(props.isDisabled)

const onChildTriggeredDisableButton = ({ value, button }: { value: boolean; button: 'positive' | 'negative' }) => {
  if (button === 'positive') {
    positiveChildDisableButton.value = value
  } else {
    negativeChildDisableButton.value = value
  }
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.check-proposal-card {
  border-radius: 3px;
  border: 1px solid $gray-700;
  padding: 19px;
  margin: 1rem 0 1rem 0;

  &:last-child {
    margin-bottom: 0;
  }

  &:first-child {
    margin-top: 0;
  }

  .check-proposal-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;

    .check-proposal-card-title {
      margin: 0;
      font-size: 20px;
      display: flex;
      align-items: center;

      i {
        color: white;
        margin-right: 10px;
        border-radius: 50%;
        background-color: #c3c7ce;
        font-size: 16px;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;

        &.is-done {
          background-color: $green;
        }
      }
    }

    .check-proposal-card-actions {
      .el-button {
        padding: 0;
        width: 40px;
        min-height: 40px;
        background-color: $gray-300;
        border: none;
        color: $blue;

        i {
          font-size: 22px;
          color: $gray-900;
        }

        &:last-child {
          margin-left: 10px;
        }

        // A disabled button keeps its grey look
        &:not(.is-disabled):hover {
          &.positive {
            background-color: $green;
          }
          &.negative {
            background-color: $error;
          }

          i {
            color: $white;
          }
        }
      }
    }
  }

  .check-proposal-card-content {
    padding-top: 20px;
  }

  .check-proposal-card-locked {
    margin: 1rem 0 0;
    font-weight: 600;
  }
}
</style>
