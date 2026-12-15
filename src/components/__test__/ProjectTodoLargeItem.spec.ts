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
    ['readonly', false, 'readonly'],
    ['full', true, 'readonly'],
  ])('hands mode %p (disabled: %p) to the step as %p', (conditionMode, isDisabled, expected) => {
    const todoWrapper = mountConditionTodo(
      { conditionMode: conditionMode as IProjectTodo['conditionMode'] },
      { isDisabled },
    )

    expect(review(todoWrapper).props('mode')).toBe(expected)
  })

  it.each([
    [undefined, false],
    [false, false],
    [true, true],
  ])('hands autoSaveComponents %p to the step as %p', (autoSaveComponents, expected) => {
    const todoWrapper = mountConditionTodo({ autoSaveComponents })

    expect(review(todoWrapper).props('autoSaveComponents')).toBe(expected)
  })

  it('shows the approve and decline buttons while the answer can be changed', () => {
    expect(hasActionButtons(mountConditionTodo({ conditionMode: 'full', autoSaveComponents: true }))).toBe(true)
    expect(hasActionButtons(mountConditionTodo({ conditionMode: 'full' }))).toBe(true)
  })

  it.each([
    ['the page sets read-only', { conditionMode: 'readonly' }, {}],
    ['the project is locked', { conditionMode: 'full' }, { isDisabled: true }],
  ] as const)('hides the approve and decline buttons when %s', (_case, todo, props) => {
    expect(hasActionButtons(mountConditionTodo(todo, props))).toBe(false)
  })

  it('keeps the buttons of a decision step', () => {
    const todoWrapper = mountConditionTodo({ type: 'decision', conditionMode: 'readonly' })

    expect(hasActionButtons(todoWrapper)).toBe(true)
  })

  const lockLine = (todoWrapper: VueWrapper) => todoWrapper.find('[data-testId="condition-answer-locked"]')

  it.each([
    ['accepted', 'proposal.answerLockedAccepted'],
    ['signed', 'proposal.answerLockedSigned'],
  ] as const)('says why a read-only answer cannot be changed (%s)', (conditionLockReason, key) => {
    const todoWrapper = mountConditionTodo({ conditionMode: 'readonly', conditionLockReason })

    expect(lockLine(todoWrapper).text()).toBe(key)
  })

  it('shows no reason for another read-only state', () => {
    expect(lockLine(mountConditionTodo({ conditionMode: 'readonly' })).exists()).toBe(false)
  })

  it('shows no reason while the answer can be changed', () => {
    expect(lockLine(mountConditionTodo({ conditionMode: 'full', conditionLockReason: 'accepted' })).exists()).toBe(
      false,
    )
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
