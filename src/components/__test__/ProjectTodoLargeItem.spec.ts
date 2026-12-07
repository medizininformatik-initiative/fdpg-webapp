import ProjectTodoLargeItem from '../ProjectTodoLargeItem.vue'
import { createTestingPinia } from '@pinia/testing'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { IProjectTodo } from '@/types/project-todo.interface'
import type { IConditionalApproval } from '@/types/proposal.types'
import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('ProjectTodoLargeItem.vue', () => {
  let wrapper: VueWrapper
  beforeEach(() => {
    wrapper = mount(ProjectTodoLargeItem, {
      props: { projectTodo: {} as IProjectTodo },
      global: {
        plugins: [createTestingPinia()],
        stubs: [],
      },
    })
  })
  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  it('passes the data amount, the condition and the project component ids to the approve action', async () => {
    const action = vi.fn()
    const condition = {
      location: 'UKL',
      dataAmount: 25,
      conditionReasoning: 'Condition',
      projectComponentIds: ['component-a'],
    } as IConditionalApproval
    const todoWrapper = mount(ProjectTodoLargeItem, {
      props: {
        projectTodo: {
          title: 'title',
          description: 'description',
          action,
          type: 'condition-check',
          testId: 'todo__button__review__uac__condition',
          condition,
          readonly: false,
        } as IProjectTodo,
        hasActions: true,
      },
      global: {
        plugins: [createTestingPinia()],
        stubs: { ProjectTodosConditionReview: true },
      },
    })

    await todoWrapper.find('[data-testId="todo__button__review__uac__condition__true"]').trigger('click')
    await todoWrapper.find('[data-testId="todo__button__review__uac__condition__false"]').trigger('click')

    expect(action).toHaveBeenNthCalledWith(1, true, 25, 'Condition', ['component-a'])
    expect(action).toHaveBeenNthCalledWith(2, false)
  })
})
