<template>
  <div class="form-group-wrapper">
    <el-card class="form-group" v-if="!isRegisteringForm">
      <el-row :gutter="20">
        <el-col :sm="24" :md="12">
          <FdpgFormItem prop="projectResponsible.projectResponsibility.applicantIsProjectResponsible">
            <FdpgLabel html-for="proposal.applicantIsProjectResponsible" />
            <el-checkbox
              v-model="projectResponsible.projectResponsibility.applicantIsProjectResponsible"
              :size="FdpgInputSize.Small"
              :disabled="reviewMode || projectResponsible.projectResponsibility.isDone"
              class="fdpg-checkbox"
              name="applicantIsProjectResponsible"
              data-testId="projectResponsible.projectResponsibility.applicantIsProjectResponsible"
            >
              {{ $t('proposal.applicantIsProjectResponsible') }}</el-checkbox
            >
          </FdpgFormItem>
        </el-col>
      </el-row>
    </el-card>

    <TaskViewer :object-id="projectResponsible.projectResponsibility._id" />

    <template v-if="!projectResponsible.projectResponsibility.applicantIsProjectResponsible">
      <ProjectResearcher
        v-model="projectResponsible.researcher"
        :review-mode="reviewMode"
        :form-ref="formRef"
        identifier="projectResponsible"
        :optional="isOptional"
      ></ProjectResearcher>
      <TaskViewer :object-id="projectResponsible.researcher._id" />

      <ProjectInstitute
        v-model="projectResponsible.institute"
        :review-mode="reviewMode"
        :form-ref="formRef"
        identifier="projectResponsible"
        :locations="locations"
        :optional="isOptional"
      ></ProjectInstitute>

      <TaskViewer :object-id="projectResponsible.institute._id" />

      <ProjectParticipantCategory
        v-model="projectResponsible.participantCategory"
        :review-mode="reviewMode"
        :form-ref="formRef"
        :required="!isOptional"
        identifier="projectResponsible"
        v-if="!isRegisteringForm"
      ></ProjectParticipantCategory>

      <TaskViewer :object-id="projectResponsible.participantCategory._id" />
    </template>
  </div>
</template>

<script setup lang="ts">
import FdpgFormItem from '@/components/FdpgFormItem.vue'
import FdpgLabel from '@/components/FdpgLabel.vue'
import TaskViewer from '@/components/TaskViewer/TaskViewer.vue'
import { FdpgInputSize } from '@/types/component.types'
import type { IProjectResponsible } from '@/types/proposal.types'
import { useVModel } from '@vueuse/core'
import type { FormInstance } from 'element-plus'
import { computed, watch, type PropType } from 'vue'
import ProjectInstitute from './ProjectInstitute.vue'
import ProjectParticipantCategory from './ProjectParticipantCategory.vue'
import ProjectResearcher from './ProjectResearcher.vue'
import type { ILocation } from '@/types/location.types'
import { hasResponsibleAnswer, RESPONSIBLE_FIELD_PROPS } from '@/utils/optional-basic-fields.util'

const props = defineProps({
  modelValue: {
    type: Object as PropType<IProjectResponsible>,
    required: true,
  },

  formRef: {
    type: Object as PropType<FormInstance>,
    required: false,
    default: () => undefined,
  },

  reviewMode: {
    type: Boolean,
    default: false,
  },
  isRegisteringForm: {
    type: Boolean,
    default: false,
  },
  locations: {
    type: Array as PropType<ILocation[]>,
    required: true,
    default: [],
  },
  /**
   * FDPG-7: an application to a configured data source need not name a responsible person. Once the researcher types
   * one in, it is checked as today, so it is complete or absent; the API follows the same rule.
   */
  optional: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const projectResponsible = useVModel(props, 'modelValue', emit)

const isOptional = computed(() => props.optional && !hasResponsibleAnswer(projectResponsible.value))

// Fields marked red while the block was answered are cleared once it is empty again and no longer required.
watch(isOptional, (optional) => {
  if (optional) {
    props.formRef?.clearValidate(RESPONSIBLE_FIELD_PROPS)
  }
})
</script>
