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

  const entries = [{ projectComponentId: 'component-a', dataAmount: 5 }]
  const mountConditionTodo = (todo: Partial<IProjectTodo>, props: Record<string, unknown> = {}) =>
    mount(ProjectTodoLargeItem, {
      props: {
        projectTodo: {
          title: 'title',
          description: 'description',
          action: vi.fn(),
          type: 'condition-check',
          testId: 'todo__button__review__uac__condition',
          condition: { location: 'UKL', dataAmount: 25, conditionReasoning: 'Condition' } as IConditionalApproval,
          readonly: false,
          ...todo,
        } as IProjectTodo,
        hasActions: true,
        ...props,
      },
      global: {
        plugins: [createTestingPinia()],
        stubs: { ProjectTodosConditionReview: true },
      },
    })
  const review = (todoWrapper: VueWrapper) => todoWrapper.findComponent({ name: 'ProjectTodosConditionReview' })
  const hasActionButtons = (todoWrapper: VueWrapper) =>
    todoWrapper.find('[data-testId="todo__button__review__uac__condition__true"]').exists()

  it.each([
    [undefined, false, 'full'],
    ['full', false, 'full'],
    ['componentsOnly', false, 'componentsOnly'],
    ['readonly', false, 'readonly'],
    ['full', true, 'readonly'],
    ['componentsOnly', true, 'readonly'],
  ])('hands mode %p (disabled: %p) to the step as %p', (conditionMode, isDisabled, expected) => {
    const todoWrapper = mountConditionTodo(
      { conditionMode: conditionMode as IProjectTodo['conditionMode'] },
      { isDisabled },
    )

    expect(review(todoWrapper).props('mode')).toBe(expected)
  })

  it('hides the approve and decline buttons in componentsOnly', () => {
    expect(hasActionButtons(mountConditionTodo({ conditionMode: 'componentsOnly' }))).toBe(false)
    expect(hasActionButtons(mountConditionTodo({ conditionMode: 'full' }))).toBe(true)
  })

  it('hands the saved components to the todo action', async () => {
    const action = vi.fn()
    const todoWrapper = mountConditionTodo({ action, conditionMode: 'componentsOnly' })

    review(todoWrapper).vm.$emit('saveComponents', entries)

    expect(action).toHaveBeenCalledWith(true, 25, 'Condition', entries)
  })

  it('passes the data amount, the condition and the components with their numbers to the approve action', async () => {
    const action = vi.fn()
    const condition = {
      location: 'UKL',
      dataAmount: 25,
      conditionReasoning: 'Condition',
      projectComponentIds: ['component-a'],
      projectComponentDataAmounts: entries,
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

    expect(action).toHaveBeenNthCalledWith(1, true, 25, 'Condition', entries)
    expect(action).toHaveBeenNthCalledWith(2, false)
  })
})
