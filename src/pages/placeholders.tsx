// Screens still to build (Phases B–E). Each already sits in the real shell with the right header chip.
import { ComingSoon, Page } from '@/components/layout/Page'

export const OverviewPage = () => (
  <Page title="Overview">
    <ComingSoon what="Overview" />
  </Page>
)
export const PeoplePage = () => (
  <Page title="People" chip="local">
    <ComingSoon what="People" />
  </Page>
)
export const EntriesPage = () => (
  <Page title="Entries" chip="local">
    <ComingSoon what="Entries" />
  </Page>
)
export const AskPage = () => (
  <Page title="Ask" chip="cloud">
    <ComingSoon what="Ask" />
  </Page>
)
export const CategoriesPage = () => (
  <Page title="Categories" chip="local">
    <ComingSoon what="Categories" />
  </Page>
)
export const PrivacyPage = () => (
  <Page title="Privacy" chip="local">
    <ComingSoon what="Privacy" />
  </Page>
)
export const AddStatementPage = () => (
  <Page title="Add statement" chip="local">
    <ComingSoon what="Add statement" />
  </Page>
)
