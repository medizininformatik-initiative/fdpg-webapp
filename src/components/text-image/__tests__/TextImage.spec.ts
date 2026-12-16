import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import FdpgTextImage from '../FdpgTextImage.vue'
import TextImageDialog from '../TextImageDialog.vue'

vi.mock('vue-i18n', () => ({ useI18n: vi.fn(() => ({ t: (key: string) => key })) }))

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const choose = async (file: File) => {
  const input = screen.getByTestId('text-image-file') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await fireEvent.change(input)
}

describe('FdpgTextImage.vue (FDPG-6, FDPG-28)', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:picture')
  })

  it('shows the fetched picture with its alternative text', async () => {
    const load = vi.fn().mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    const { unmount } = render(FdpgTextImage, { props: { imageId: 'img-1', load, alt: 'The steps' } })
    await flushPromises()

    expect(load).toHaveBeenCalledWith('img-1')
    expect(screen.getByRole('img', { name: 'The steps' })).toHaveAttribute('src', 'blob:picture')
    unmount()
    expect(screen.queryByRole('img', { name: 'The steps' })).toBeNull()
  })

  it('says when the picture cannot be loaded, keeping the alternative text', async () => {
    const load = vi.fn().mockRejectedValue(httpError(404))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    render(FdpgTextImage, { props: { imageId: 'img-1', load, alt: 'The steps' } })
    await flushPromises()

    expect(screen.getByRole('img', { name: 'The steps' })).toHaveTextContent('textImage.notLoaded (The steps)')
  })
})

describe('TextImageDialog.vue (FDPG-6, FDPG-28)', () => {
  const upload = vi.fn()

  const renderDialog = async () => {
    const result = render(TextImageDialog, {
      props: { modelValue: false, upload },
      global: { plugins: [ElementPlus] },
    })
    await result.rerender({ modelValue: true, upload })
    await flushPromises()
    return result
  }

  beforeEach(() => {
    upload.mockReset()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  it.each([
    ['an SVG', new File(['<svg/>'], 'drawing.svg', { type: 'image/svg+xml' })],
    ['a GIF', new File(['GIF89a'], 'anim.gif', { type: 'image/gif' })],
    ['a program', new File(['MZ'], 'setup.exe', { type: 'application/x-msdownload' })],
  ])('refuses %s at once', async (_name, file) => {
    await renderDialog()
    await choose(file)

    expect(screen.getByTestId('text-image-file-error')).toHaveTextContent('textImage.wrongType')
    expect(screen.getByTestId('text-image-submit')).toBeDisabled()
  })

  it('refuses a picture larger than 2 MB at once', async () => {
    await renderDialog()
    await choose(new File([new Uint8Array(2_000_001)], 'big.png', { type: 'image/png' }))

    expect(screen.getByTestId('text-image-file-error')).toHaveTextContent('textImage.tooLarge')
  })

  it('needs both alternative texts before the upload', async () => {
    await renderDialog()
    await choose(new File(['png'], 'steps.png', { type: 'image/png' }))
    await fireEvent.update(screen.getByTestId('text-image-alt-de'), 'Die Schritte')
    expect(screen.getByTestId('text-image-submit')).toBeDisabled()

    await fireEvent.update(screen.getByTestId('text-image-alt-en'), '   ')
    expect(screen.getByTestId('text-image-submit')).toBeDisabled()
  })

  it('uploads the file and hands back the picture with its trimmed alternative texts', async () => {
    upload.mockResolvedValue({ imageId: 'img-1', mimetype: 'image/jpeg', size: 3 })
    const { emitted } = await renderDialog()
    await choose(new File(['jpg'], 'photo.jpg', { type: 'image/jpeg' }))
    await fireEvent.update(screen.getByTestId('text-image-alt-de'), ' Foto ')
    await fireEvent.update(screen.getByTestId('text-image-alt-en'), 'Photo')
    await fireEvent.click(screen.getByTestId('text-image-submit'))
    await flushPromises()

    expect(upload).toHaveBeenCalledWith(expect.any(File))
    expect(emitted().added).toEqual([[{ imageId: 'img-1', alt: { de: 'Foto', en: 'Photo' } }]])
    expect(emitted()['update:modelValue']).toEqual([[false]])
  })

  it.each([
    [400, 'textImage.wrongType'],
    [413, 'textImage.tooLarge'],
    [503, 'textImage.uploadFailed'],
  ])('says why the API refused the file (%s)', async (status, key) => {
    upload.mockRejectedValue(httpError(status))
    const { emitted } = await renderDialog()
    // A renamed file passes the browser's check; the API reads the bytes and refuses it.
    await choose(new File(['MZ'], 'setup.png', { type: 'image/png' }))
    await fireEvent.update(screen.getByTestId('text-image-alt-de'), 'a')
    await fireEvent.update(screen.getByTestId('text-image-alt-en'), 'b')
    await fireEvent.click(screen.getByTestId('text-image-submit'))
    await flushPromises()

    expect(screen.getByTestId('text-image-file-error')).toHaveTextContent(key)
    expect(emitted().added).toBeUndefined()
  })
})
