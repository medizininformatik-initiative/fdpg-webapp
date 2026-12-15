import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { IFormDefinition } from '@/types/form-definition.types'

/**
 * Released form versions never change, so each is fetched once per session. The wizard mounts one
 * ConfiguredStepPart per page at once; all of them share the same request.
 */
const releasedForms = new Map<string, Promise<IFormDefinition>>()

export const loadReleasedForm = (key: string, version: number): Promise<IFormDefinition> => {
  const id = `${key}@${version}`
  let form = releasedForms.get(id)
  if (!form) {
    form = new FormDefinitionService().getVersion(key, version).catch((error) => {
      // A failed request is tried again the next time.
      releasedForms.delete(id)
      throw error
    })
    releasedForms.set(id, form)
  }
  return form
}

/** For tests only. */
export const clearReleasedForms = (): void => releasedForms.clear()
