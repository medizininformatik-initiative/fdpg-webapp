<template>
  <el-aside class="fdpg-sidebar" :class="{ block: layoutStore.isSidebarVisible }">
    <img :src="logoSrc" alt="" class="logo" />
    <div class="fdpg-menu">
      <div class="fdpg-menu__top">
        <template v-for="(menu, index) of mainMenu" :key="index">
          <FdpgSidebarItemRoute v-if="menu.kind === MenuType.Route" :menu="menu" />
          <FdpgSidebarItemUrl v-if="menu.kind === MenuType.Url" :menu="menu" />
        </template>
      </div>
      <div class="fdpg-menu__bottom">
        <el-divider />
        <template v-for="(menu, index) in secondaryMenu" :key="'secondaryMenu' + index">
          <FdpgSidebarItemRoute v-if="menu.kind === MenuType.Route" :menu="menu" />
          <FdpgSidebarItemUrl v-if="menu.kind === MenuType.Url" :menu="menu" />
        </template>
      </div>
    </div>
  </el-aside>
</template>

<script setup lang="ts">
import FdpgSidebarItemUrl from '@/components/FdpgSidebarItemUrl.vue'
import FdpgSidebarItemRoute from '@/components/FdpgSidebarItemRoute.vue'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useLayoutStore } from '@/stores/layout.store'
import { Role } from '@/types/oidc.types'
import { RouteName } from '@/types/route-name.enum'
import type { SidebarMenu, SidebarRouteMenu } from '@/types/sidebar-menu.types'
import { MenuType } from '@/types/sidebar-menu.types'
import type { ComputedRef } from 'vue'
import { computed, watch } from 'vue'
import { useConfigStore } from '@/stores/config/config.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'

const configStore = useConfigStore()
const proposalStore = useProposalStore()
const layoutStore = useLayoutStore()
const authStore = useAuthStore()
const logoSrc = new URL('@/assets/img/logo/logo.svg', import.meta.url).href

const mainMenu: ComputedRef<SidebarMenu[]> = computed(() => {
  if (!authStore.singleKnownRole) return []

  const baseMenu = [...(mainMenuMap[authStore.singleKnownRole] || [])]

  // Add published page to base menu if user has RegisteringMember role (but not for RegisteringMember themselves)
  if (
    authStore.singleKnownRole !== Role.FdpgMember &&
    authStore.singleKnownRole !== Role.RegisteringMember &&
    authStore.singleKnownRole !== Role.DataSourceAdmin
  ) {
    const hasRegisteringMemberRole = authStore.isRegisteringMember
    if (hasRegisteringMemberRole) {
      const publishedMenuItem: SidebarRouteMenu = {
        kind: MenuType.Route,
        to: RouteName.Published,
        title: 'sidebar.published',
        icon: 'bi bi-journal-check',
      }

      baseMenu.push(publishedMenuItem)
    }
  }

  return baseMenu
})

interface Menu {
  [key: string]: SidebarMenu[]
}

const fdpgRoleSidebar: SidebarMenu[] = [
  {
    kind: MenuType.Route,
    to: RouteName.Overview,
    title: 'sidebar.overview',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Dashboard,
    title: 'general.requested',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Pending,
    title: 'general.pending',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Ongoing,
    title: 'general.current',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Completed,
    title: 'general.completed',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Published,
    title: 'sidebar.published',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Archived,
    title: 'general.archive',
  },
  {
    kind: MenuType.Route,
    to: RouteName.Locations,
    title: 'general.locations',
  },
]

const mainMenuMap: Menu = {
  [Role.DataSourceAdmin]: [
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminHome,
      title: 'sidebar.myDataSource',
      icon: 'bi bi-house-fill',
    },
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminForm,
      title: 'sidebar.formEditor',
      icon: 'bi bi-ui-checks',
    },
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminVariables,
      title: 'sidebar.variables',
      icon: 'bi bi-table',
    },
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminHolders,
      title: 'sidebar.dataHolders',
      icon: 'bi bi-building',
    },
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminPreview,
      title: 'admin.formPreview_title',
      icon: 'bi bi-eye-fill',
    },
  ],
  [Role.Admin]: [
    {
      kind: MenuType.Route,
      to: RouteName.Dashboard,
      title: 'sidebar.dashboard',
      icon: 'bi bi-folder-fill',
    },
    {
      kind: MenuType.Route,
      to: RouteName.Archived,
      title: 'general.archive',
      icon: 'bi bi-archive-fill',
    },
    // Phase 1 (delivery A)
    {
      kind: MenuType.Route,
      to: RouteName.AdminRecords,
      title: 'sidebar.records',
      icon: 'bi bi-cloud-download',
    },
    {
      kind: MenuType.Route,
      to: RouteName.AdminDataHolders,
      title: 'sidebar.dataHolders',
      icon: 'bi bi-building',
    },
    {
      kind: MenuType.Route,
      to: RouteName.AdminRegistry,
      title: 'sidebar.registry',
      icon: 'bi bi-database',
    },
    {
      kind: MenuType.Route,
      to: RouteName.AdminReleases,
      title: 'sidebar.releases',
      icon: 'bi bi-check2-square',
    },
    {
      kind: MenuType.Route,
      to: RouteName.AdminGuide,
      title: 'sidebar.guidePage',
      icon: 'bi bi-signpost',
    },
  ],
  [Role.FdpgMember]: [
    ...fdpgRoleSidebar,
    {
      kind: MenuType.Route,
      to: RouteName.DataSourceAdminPreview,
      title: 'admin.formPreview_title',
    },
  ],
  [Role.DataSourceMember]: [...fdpgRoleSidebar],
  [Role.Researcher]: [
    {
      kind: MenuType.Route,
      to: RouteName.Dashboard,
      title: 'sidebar.dashboard',
      icon: 'bi bi-folder-fill',
    },
    {
      kind: MenuType.Route,
      to: RouteName.Archived,
      title: 'general.archive',
      icon: 'bi bi-archive-fill',
    },
  ],
  [Role.DizMember]: [
    {
      kind: MenuType.Route,
      to: RouteName.Dashboard,
      title: 'sidebar.dashboard',
      icon: 'bi bi-folder-fill',
    },
    {
      kind: MenuType.Route,
      to: RouteName.Archived,
      title: 'general.archive',
      icon: 'bi bi-archive-fill',
    },
  ],
  [Role.UacMember]: [
    {
      kind: MenuType.Route,
      to: RouteName.Dashboard,
      title: 'sidebar.dashboard',
      icon: 'bi bi-folder-fill',
    },
    {
      kind: MenuType.Route,
      to: RouteName.Archived,
      title: 'general.archive',
      icon: 'bi bi-archive-fill',
    },
  ],
  [Role.RegisteringMember]: [
    {
      kind: MenuType.Route,
      to: RouteName.Published,
      title: 'sidebar.published',
      icon: 'bi bi-journal-check',
    },
    {
      kind: MenuType.Route,
      to: RouteName.Archived,
      title: 'general.archive',
      icon: 'bi bi-archive-fill',
    },
  ],
  [Role.DataManagementOffice]: [
    {
      kind: MenuType.Route,
      to: RouteName.Dashboard,
      title: 'sidebar.dashboard',
      icon: 'bi bi-folder-fill',
    },
  ],
}

const secondaryMenu: SidebarMenu[] = [
  {
    kind: MenuType.Url,
    title: 'sidebar.contact',
    url: 'mailto:info@forschen-fuer-gesundheit.de',
    icon: 'fa-regular fa-envelope',
  },
  {
    kind: MenuType.Url,
    title: 'sidebar.privacyNotice',
    url: 'https://forschen-fuer-gesundheit.de/nutzungsbedingungen.php#datenschutz',
    icon: 'fa fa-lock',
  },
  {
    kind: MenuType.Url,
    title: 'sidebar.terms',
    url: 'https://forschen-fuer-gesundheit.de/nutzungsbedingungen.php',
    icon: 'fa fa-section',
  },
]
watch(
  () => authStore.singleKnownRole,
  (newRole, oldRole) => {
    // A DataSourceAdmin never reads applications, and the API refuses the role on both calls (FA-36).
    if (newRole !== oldRole && newRole !== Role.DataSourceAdmin) {
      proposalStore.getStatistics()
      configStore.getAlertConfig()
    }
  },
  { immediate: true },
)
</script>

<style lang="scss">
@use '@/assets/sass/variable' as *;

@mixin sidebar-block {
  width: $sidebar-width !important;
  transition-timing-function: ease;
}

.fdpg-sidebar {
  height: 100%;
  display: flex;
  position: fixed;
  padding: 46px 10px;
  background: $white;
  flex-direction: column;
  z-index: $sidebar-z-index;
  border-right: 1px solid $gray-500;
  transition-duration: $sidebar-transition-duration;
  @include sidebar-block;

  .logo {
    width: 179px;
    margin-left: 29px;
  }

  .fdpg-menu {
    width: 100%;
    height: 100%;
    margin-top: 15px;
    border-right: none;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    .fdpg-menu__item {
      height: 44px;
      margin: 8px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 600;
      color: $gray-900;
      line-height: 45px;
      border-radius: 4px;
      padding: 0 20px !important;
      text-decoration-line: none;

      &.fdpg-menu__item--exact-active,
      &:focus,
      &:hover {
        background-color: $gray-300;
      }

      i {
        color: $gray-900;
        width: 20px;
        text-align: center;
        font-size: 20px;
        margin-right: 8px;
        margin-left: 2px;
      }

      &.fdpg-menu__item--exact-active {
        i {
          color: $blue;
        }
      }

      .fdpg-menu__wrapper {
        display: flex;
        align-items: center;
      }
      .fdpg-sidebar__url {
        color: $gray-900;
        text-decoration: none;
      }

      .fdpg-menu__icons {
        display: flex;
        flex-wrap: nowrap;
        gap: 3px;
        justify-content: flex-end;
        min-width: fit-content;
        max-width: 120px;

        .fdpg-menu__icon {
          border-radius: 4px;
          padding: 0 3px;
          line-height: 18px;
          border: 1px solid;
          font-size: 11px;
          min-width: 18px;
          max-width: 50px;
          text-align: center;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;

          &--critical {
            background: $error;
            border-color: $error;
            color: $white;
          }

          &--high {
            background: $blue;
            border-color: $blue;
            color: $white;
          }

          &--medium {
            background: $white;
            border-color: $white;
            color: $black;
          }

          &--low {
            background: rgba(106, 116, 132, 0.1);
            border-color: rgba(106, 116, 132, 0.1);
            color: $gray-900;
          }
        }
      }
    }

    .el-divider {
      background-color: $gray-300;

      &.el-divider--horizontal {
        height: 2px;
        margin: 23px 0;
      }
    }
  }

  @media (max-width: $md) {
    padding: 46px 0;
    width: 0 !important;
    transition-timing-function: cubic-bezier(0.99, 0.01, 0.25, 1);
  }

  &.block {
    @include sidebar-block;
  }
}
</style>
