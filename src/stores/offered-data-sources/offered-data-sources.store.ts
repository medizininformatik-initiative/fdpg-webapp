import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import type { IOfferedDataSource, IOfferedDataSourceSearch } from '@/types/data-source-config.types'
import { defineStore } from 'pinia'

interface IOfferedDataSourcesState {
  /** Page 1: the configured data sources researchers can choose now. */
  offered: IOfferedDataSource[]
  /**
   * Page 1 with search words: the configured data sources the API found for them (FDPG-27). The page applies the
   * data-holder filter to this answer itself.
   */
  results: IOfferedDataSource[]
  /** True from a change of the filters until the answer to the latest search. */
  searching: boolean
  /** True when the latest search failed; the page then claims no empty result. */
  searchFailed: boolean
  /** Counts the changes of the search, so that a late answer to an older search, or a late first load, is dropped. */
  searchRun: number
  /**
   * Configured data sources only, by key: the offered ones and those an application already holds (also when
   * paused). Never holds MII or the built-in DIfE; those stay in the config store (PHASE1-RULES decision 2).
   */
  configuredByKey: Record<string, IOfferedDataSource>
}

/** The configured data sources as researchers see them (FDPG-26), and the search of page 1 (FDPG-27). */
export const useOfferedDataSourcesStore = defineStore('OfferedDataSources', {
  state: (): IOfferedDataSourcesState => ({
    offered: [],
    results: [],
    searching: false,
    searchFailed: false,
    searchRun: 0,
    configuredByKey: {},
  }),

  actions: {
    /** Loads page 1's full list; the results follow it only while no search started in the meantime. */
    async loadOffered(): Promise<void> {
      const run = this.searchRun
      try {
        this.offered = await new DataSourceConfigService().getOffered()
        this.offered.forEach((dataSource) => (this.configuredByKey[dataSource.key] = dataSource))
      } catch (error) {
        console.warn(error)
        this.offered = []
      }
      if (run === this.searchRun) {
        this.results = this.offered
      }
    },

    /**
     * The page changed the search and will ask the API shortly. Any answer still on its way belongs to an older
     * search and is dropped; until the new answer the page claims no empty result.
     */
    markSearchPending(): void {
      this.searchRun++
      this.searching = true
    },

    /** Asks the API for the configured data sources that match; only the answer to the latest search counts. */
    async searchOffered(filters: IOfferedDataSourceSearch): Promise<void> {
      const run = ++this.searchRun
      this.searching = true
      try {
        const results = await new DataSourceConfigService().getOffered(filters)
        if (run === this.searchRun) {
          this.results = results
          this.searchFailed = false
        }
      } catch (error) {
        console.warn(error)
        if (run === this.searchRun) {
          this.results = []
          this.searchFailed = true
        }
      } finally {
        if (run === this.searchRun) {
          this.searching = false
        }
      }
    },

    /** Ends the search: a pending answer is dropped and the next search starts from the full list. */
    clearSearch(): void {
      this.searchRun++
      this.results = this.offered
      this.searching = false
      this.searchFailed = false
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
