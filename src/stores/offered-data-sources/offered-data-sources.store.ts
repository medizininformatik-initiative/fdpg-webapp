import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import type { IOfferedDataSource } from '@/types/data-source-config.types'
import { defineStore } from 'pinia'

interface IOfferedDataSourcesState {
  /** Page 1: the configured data sources researchers can choose now. */
  offered: IOfferedDataSource[]
  /**
   * Configured data sources only, by key: the offered ones and those an application already holds (also when
   * paused). Never holds MII or the built-in DIfE; those stay in the config store (PHASE1-RULES decision 2).
   */
  configuredByKey: Record<string, IOfferedDataSource>
}

/** The configured data sources as researchers see them (FDPG-26). */
export const useOfferedDataSourcesStore = defineStore('OfferedDataSources', {
  state: (): IOfferedDataSourcesState => ({
    offered: [],
    configuredByKey: {},
  }),

  actions: {
    async loadOffered(): Promise<void> {
      try {
        this.offered = await new DataSourceConfigService().getOffered()
        this.offered.forEach((dataSource) => (this.configuredByKey[dataSource.key] = dataSource))
      } catch (error) {
        console.warn(error)
        this.offered = []
      }
    },

    /** Loads a data source an application holds, unless already known; a paused one is still found. */
    async loadOne(key: string): Promise<void> {
      if (this.configuredByKey[key]) {
        return
      }
      try {
        this.configuredByKey[key] = await new DataSourceConfigService().getOfferedOne(key)
      } catch (error) {
        console.warn(error)
      }
    },
  },
})
