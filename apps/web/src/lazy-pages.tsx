// Lazy-loaded page components for route-based code splitting.
import { lazyWithRetry as lazy } from '@/shared/lib/lazy-with-retry'

const Login = lazy(() => import('@/features/auth/login').then((m) => ({ default: m.Login })))
const ForgotPassword = lazy(() =>
  import('@/features/auth/forgot-password').then((m) => ({ default: m.ForgotPassword })),
)
const AcceptInvite = lazy(() =>
  import('@/features/auth/accept-invite').then((m) => ({ default: m.AcceptInvite })),
)
const ResetPassword = lazy(() =>
  import('@/features/auth/reset-password').then((m) => ({ default: m.ResetPassword })),
)
const TeamManagement = lazy(() =>
  import('@/features/team').then((m) => ({ default: m.TeamManagement })),
)
const Accounts = lazy(() => import('@/features/accounts').then((m) => ({ default: m.Accounts })))
const AccountDetail = lazy(() =>
  import('@/features/accounts/account-detail').then((m) => ({ default: m.AccountDetail })),
)
const AccountWorkspace = lazy(() =>
  import('@/features/account-workspace').then((m) => ({ default: m.AccountWorkspace })),
)
const Projects = lazy(() => import('@/features/projects').then((m) => ({ default: m.Projects })))
const DeliverablesListPage = lazy(() =>
  import('@/features/projects/deliverables-list').then((m) => ({
    default: m.DeliverablesListPage,
  })),
)
const ProjectDetail = lazy(() =>
  import('@/features/projects/project-detail').then((m) => ({ default: m.ProjectDetail })),
)
const ProjectDeliverableDetail = lazy(() =>
  import('@/features/projects/components/deliverable-detail').then((m) => ({
    default: m.DeliverableDetail,
  })),
)
const Conversations = lazy(() =>
  import('@/features/conversations').then((m) => ({ default: m.Conversations })),
)
const DmRedirector = lazy(() =>
  import('@/features/conversations/dm-redirector').then((m) => ({ default: m.DmRedirector })),
)
const ImportChatModal = lazy(() =>
  import('@/features/import-chat/components/import-chat-modal').then((m) => ({
    default: m.ImportChatModal,
  })),
)
const MessageActionModals = lazy(() =>
  import('@/features/message-to-task').then((m) => ({
    default: m.MessageActionModals,
  })),
)
const Meetings = lazy(() => import('@/features/meetings').then((m) => ({ default: m.Meetings })))
const MeetingDetailPage = lazy(() =>
  import('@/features/meetings/components/meeting-detail-page').then((m) => ({
    default: m.MeetingDetailPage,
  })),
)
const LegacyMeetingRedirect = lazy(() =>
  import('@/features/meetings/components/legacy-meeting-redirect').then((m) => ({
    default: m.LegacyMeetingRedirect,
  })),
)
const Calendar = lazy(() => import('@/features/calendar').then((m) => ({ default: m.Calendar })))
const Files = lazy(() => import('@/features/files').then((m) => ({ default: m.Files })))
const Dashboard = lazy(() => import('@/features/dashboard').then((m) => ({ default: m.Dashboard })))
const FiverrDashboard = lazy(() =>
  import('@/features/fiverr-dashboard').then((m) => ({ default: m.FiverrDashboard })),
)
const Tasks = lazy(() => import('@/features/tasks').then((m) => ({ default: m.Tasks })))
const TaskDetailModal = lazy(() => import('@/features/tasks/task-detail-modal'))
const Blockers = lazy(() => import('@/features/blockers').then((m) => ({ default: m.Blockers })))
const BlockerDetailModal = lazy(() => import('@/features/blockers/blocker-detail-modal'))
const Activity = lazy(() => import('@/features/activity').then((m) => ({ default: m.Activity })))
const Settings = lazy(() => import('@/features/settings').then((m) => ({ default: m.Settings })))
const EmployeesPage = lazy(() =>
  import('@/features/employees').then((m) => ({ default: m.EmployeesPage })),
)
const EmployeeProfileModal = lazy(() =>
  import('@/features/employees/employee-profile-modal').then((m) => ({
    default: m.EmployeeProfileModal,
  })),
)
const SalesChannels = lazy(() =>
  import('@/features/sales-channels').then((m) => ({ default: m.SalesChannels })),
)
const SalesChannelDetail = lazy(() => import('@/features/sales-channels/sales-channel-detail'))
const Opportunities = lazy(() =>
  import('@/features/opportunities').then((m) => ({ default: m.Opportunities })),
)
const OpportunityDetailModal = lazy(
  () => import('@/features/opportunities/opportunity-detail-modal'),
)
const Docs = lazy(() => import('@/features/docs').then((m) => ({ default: m.Docs })))
const PublicDoc = lazy(() =>
  import('@/features/docs/public-doc').then((m) => ({ default: m.PublicDoc })),
)
const PublicFile = lazy(() =>
  import('@/features/files/public-file').then((m) => ({ default: m.PublicFile })),
)
const OAuthConsent = lazy(() =>
  import('@/features/oauth-consent').then((m) => ({ default: m.OAuthConsent })),
)
const AccessRolesPage = lazy(() =>
  import('@/features/access-roles').then((m) => ({ default: m.AccessRolesPage })),
)
const Trash = lazy(() => import('@/features/trash').then((m) => ({ default: m.Trash })))
const Attendance = lazy(() =>
  import('@/features/attendance').then((m) => ({ default: m.TeamAttendancePage })),
)
const LeavesAdminPage = lazy(() =>
  import('@/features/leaves').then((m) => ({ default: m.LeavesAdminPage })),
)
const AssetsListPage = lazy(() =>
  import('@/features/assets').then((m) => ({ default: m.AssetsListPage })),
)
const HiringPage = lazy(() => import('@/features/hiring').then((m) => ({ default: m.HiringPage })))
const CandidateDetailPage = lazy(() =>
  import('@/features/hiring').then((m) => ({ default: m.CandidateDetailPage })),
)
const ClientShell = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientShell })),
)
const ClientTasksPage = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientTasksPage })),
)
const ClientVaultPage = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientVaultPage })),
)
const ClientBlockersPage = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientBlockersPage })),
)
const ClientFilesPage = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientFilesPage })),
)
const ClientDocsPage = lazy(() =>
  import('@/features/client-portal').then((m) => ({ default: m.ClientDocsPage })),
)
export {
  Login,
  ForgotPassword,
  AcceptInvite,
  ResetPassword,
  TeamManagement,
  Accounts,
  AccountDetail,
  AccountWorkspace,
  Projects,
  DeliverablesListPage,
  ProjectDetail,
  ProjectDeliverableDetail,
  Conversations,
  DmRedirector,
  ImportChatModal,
  MessageActionModals,
  Meetings,
  MeetingDetailPage,
  LegacyMeetingRedirect,
  Calendar,
  Files,
  Dashboard,
  FiverrDashboard,
  Tasks,
  TaskDetailModal,
  Blockers,
  BlockerDetailModal,
  Activity,
  Settings,
  EmployeesPage,
  EmployeeProfileModal,
  SalesChannels,
  SalesChannelDetail,
  Opportunities,
  OpportunityDetailModal,
  Docs,
  PublicDoc,
  PublicFile,
  OAuthConsent,
  Trash,
  AccessRolesPage,
  Attendance,
  LeavesAdminPage,
  AssetsListPage,
  HiringPage,
  CandidateDetailPage,
  ClientShell,
  ClientTasksPage,
  ClientVaultPage,
  ClientBlockersPage,
  ClientFilesPage,
  ClientDocsPage,
}

export const PortfolioPage = lazy(() =>
  import('./features/portfolio').then((m) => ({ default: m.PortfolioPage })),
)
