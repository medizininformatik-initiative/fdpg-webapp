import type { ILocalizedText } from './data-source-config.types'

/**
 * A picture placed in the guide page (FDPG-6) or in a data source's guidance for researchers (FDPG-28): the uploaded
 * file, named by its id, and its alternative text in German and English. The API serves the file; a text never
 * holds an address.
 */
export interface ITextImage {
  imageId: string
  /** Plain text; both languages are required. */
  alt?: ILocalizedText
}

/** What an upload returns. */
export interface ITextImageUploaded {
  imageId: string
  mimetype: string
  size: number
}

/** The API's limits (`MAX_TEXT_IMAGE_BYTES`, `TEXT_IMAGE_LIMITS` in fdpg-api). */
export const TEXT_IMAGE_LIMITS = {
  /** 2 MB. */
  bytes: 2_000_000,
  altText: 250,
  guidanceImages: 20,
} as const

/**
 * PNG, JPEG and SVG. The API reads the real type from the content and removes script, event handlers and external
 * references from an SVG before it stores it. Pictures are only ever shown through `<img>` (`FdpgTextImage.vue`).
 */
export const TEXT_IMAGE_ACCEPT = 'image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg'
export const TEXT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml']
/** File endings checked when the browser reports no type for a file. */
export const TEXT_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'svg']

/** A first check in the browser: the declared type, or the file ending when the browser declares none. */
export const isTextImageFile = (file: Pick<File, 'name' | 'type'>): boolean => {
  if (file.type) {
    return TEXT_IMAGE_TYPES.includes(file.type)
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return file.name.includes('.') && TEXT_IMAGE_EXTENSIONS.includes(extension)
}

/** Whether both alternative texts are given. */
export const hasBothAltTexts = (image: Pick<ITextImage, 'alt'>): boolean =>
  !!image.alt?.de?.trim() && !!image.alt?.en?.trim()
