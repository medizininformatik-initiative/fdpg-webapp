import { render, screen } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import GuideContent from '../GuideContent.vue'
import { GuideBlockType, type IGuideBlock } from '@/types/guide.types'

const locale = ref('en')
vi.mock('vue-i18n', () => ({ useI18n: vi.fn(() => ({ t: (key: string) => key, locale })) }))
const getGuideImage = vi.fn()
vi.mock('@/services/guide/guide.service', () => ({
  GuideService: vi.fn().mockImplementation(() => ({ getImage: getGuideImage })),
}))

const blocks: IGuideBlock[] = [
  { type: GuideBlockType.Heading, text: { de: 'Vor dem Start', en: 'Before you start' } },
  { type: GuideBlockType.Text, text: { de: '<p>Deutsch</p>', en: '<p>Read <strong>this</strong>.</p>' } },
  { type: GuideBlockType.List, items: [{ de: 'Eins', en: 'One' }, { de: 'Nur Deutsch' }] },
  { type: GuideBlockType.Note, text: { de: '<p>Wichtig</p>' } },
]

describe('GuideContent.vue (FDPG-6)', () => {
  it('shows every block in the screen language, and the other language where one is missing', () => {
    render(GuideContent, { props: { blocks }, global: { plugins: [ElementPlus] } })

    expect(screen.getByRole('heading', { name: 'Before you start' })).toBeInTheDocument()
    expect(screen.getByText('this').tagName).toBe('STRONG')
    expect(screen.getByText('One')).toBeInTheDocument()
    expect(screen.getByText('Nur Deutsch')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Wichtig')
  })

  it('shows a picture with its alternative text in the language shown, fetched with the token (FDPG-6)', async () => {
    getGuideImage.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    URL.createObjectURL = vi.fn(() => 'blob:steps')
    render(GuideContent, {
      props: {
        blocks: [{ type: GuideBlockType.Image, imageId: 'img-1', alt: { de: 'Die Schritte', en: 'The steps' } }],
        language: 'de',
      },
      global: { plugins: [ElementPlus] },
    })
    await flushPromises()

    const image = screen.getByRole('img', { name: 'Die Schritte' })
    expect(image).toHaveAttribute('src', 'blob:steps')
    expect(getGuideImage).toHaveBeenCalledWith('img-1')
  })

  it('renders a guide without pictures as before, with no picture and no request', () => {
    getGuideImage.mockClear()
    const { container } = render(GuideContent, { props: { blocks }, global: { plugins: [ElementPlus] } })

    expect(container.querySelector('img, figure')).toBeNull()
    expect(getGuideImage).not.toHaveBeenCalled()
  })

  it('shows the language it is given', () => {
    render(GuideContent, { props: { blocks, language: 'de' }, global: { plugins: [ElementPlus] } })

    expect(screen.getByRole('heading', { name: 'Vor dem Start' })).toBeInTheDocument()
    expect(screen.getByText('Deutsch')).toBeInTheDocument()
  })
})
