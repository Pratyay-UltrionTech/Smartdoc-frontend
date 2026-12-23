import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import {
  RequireAdmin,
  RequireAuth,
  RequireClientAdmin,
  RequireCompanyUser,
  RequireTool,
  RequireWorkflow,
} from './auth/RequireAuth'
import AnalyticsPage from './pages/AnalyticsPage'
import DocumentIntelligencePage from './pages/DocumentIntelligencePage'
import HeroPage from './pages/HeroPage'
import HomePage from './pages/HomePage'
import IntelligentQnAPage from './pages/IntelligentQnAPage'
import LoginPage from './pages/LoginPage'
import AddCompanyPage from './pages/AddCompanyPage'
import CompanyUsersPage from './pages/CompanyUsersPage'
import CompanyUsagePage from './pages/CompanyUsagePage'
import MembersPage from './pages/MembersPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectFileAiPage from './pages/ProjectFileAiPage'
import WorkflowPage from './pages/WorkflowPage'
import CreateWorkflowPage from './pages/CreateWorkflowPage'
import MyApprovalsPage from './pages/MyApprovalsPage'
import FolderApprovalFilesPage from './pages/FolderApprovalFilesPage'
import ApprovalReviewPage from './pages/ApprovalReviewPage'
import RbacPage from './pages/RbacPage'
import WorkspaceUsersPage from './pages/WorkspaceUsersPage'
import SideBySideComparePage from './pages/SideBySideComparePage'
import SmartComparePage from './pages/SmartComparePage'
import UniversalDocumentsPage from './pages/UniversalDocumentsPage'
import PiiDetectorPage from './pages/pii/PiiDetectorPage'
import AuditTrailPage from './pages/audit/AuditTrailPage'

const BatchProcessingPage = lazy(() => import('./pages/batch/BatchProcessingPage'))
const BatchUploadPage = lazy(() => import('./pages/batch/BatchUploadPage'))
const BatchUploadResultsPage = lazy(() => import('./pages/batch/BatchUploadResultsPage'))
const BatchDocumentViewerPage = lazy(() => import('./pages/batch/BatchDocumentViewerPage'))

function BatchRouteFallback() {
  return (
    <div className="batch-page" aria-busy="true">
      <div className="udi-skeleton-list" aria-hidden>
        <div className="udi-skeleton-row" />
        <div className="udi-skeleton-row" />
        <div className="udi-skeleton-row" />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/welcome" element={<HeroPage />} />      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route element={<RequireCompanyUser />}>
            <Route path="workspace/projects" element={<ProjectsPage />} />
            <Route path="workspace/projects/:projectId/files/:fileId/ai" element={<ProjectFileAiPage />} />
            <Route path="workspace/my-approvals" element={<MyApprovalsPage />} />
            <Route path="workspace/my-approvals/folder/:folderId" element={<FolderApprovalFilesPage />} />
            <Route path="workspace/my-approvals/:approvalId" element={<ApprovalReviewPage />} />
            <Route element={<RequireWorkflow />}>
              <Route path="workspace/workflow" element={<WorkflowPage />} />
              <Route path="workspace/workflow/new" element={<CreateWorkflowPage />} />
              <Route path="workspace/workflow/:workflowId" element={<CreateWorkflowPage />} />
            </Route>
          </Route>
          <Route element={<RequireClientAdmin />}>
            <Route path="workspace/users" element={<WorkspaceUsersPage />} />
            <Route path="workspace/rbac" element={<RbacPage />} />
          </Route>
          <Route element={<RequireTool toolKey="document-intelligence" />}>
            <Route path="document-intelligence" element={<DocumentIntelligencePage />} />
          </Route>
          <Route element={<RequireTool toolKey="universal-documents" />}>
            <Route path="universal-documents" element={<UniversalDocumentsPage />} />
          </Route>
          <Route element={<RequireTool toolKey="analytics" />}>
            <Route path="analytics" element={<AnalyticsPage />} />
          </Route>
          <Route element={<RequireTool toolKey="intelligent-qna" />}>
            <Route path="intelligent-qna" element={<IntelligentQnAPage />} />
          </Route>
          <Route element={<RequireTool toolKey="document-comparison" />}>
            <Route path="document-comparison/smart-compare" element={<SmartComparePage />} />
            <Route path="document-comparison/side-by-side" element={<SideBySideComparePage />} />
          </Route>
          <Route element={<RequireTool toolKey="pii-detector" />}>
            <Route path="pii-detector" element={<PiiDetectorPage />} />
          </Route>
          <Route element={<RequireTool toolKey="audit-trail" />}>
            <Route path="audit-trail" element={<AuditTrailPage />} />
          </Route>
          <Route element={<RequireTool toolKey="batch-processing" />}>
            <Route path="batch-processing" element={<Navigate to="/batch-processing/config" replace />} />
            <Route
              path="batch-processing/config"
              element={
                <Suspense fallback={<BatchRouteFallback />}>
                  <BatchProcessingPage />
                </Suspense>
              }
            />
            <Route
              path="batch-processing/upload"
              element={
                <Suspense fallback={<BatchRouteFallback />}>
                  <BatchUploadPage />
                </Suspense>
              }
            />
            <Route
              path="batch-processing/upload/results/:jobId"
              element={
                <Suspense fallback={<BatchRouteFallback />}>
                  <BatchUploadResultsPage />
                </Suspense>
              }
            />
            <Route
              path="batch-processing/upload/results/:jobId/document/:uploadId"
              element={
                <Suspense fallback={<BatchRouteFallback />}>
                  <BatchDocumentViewerPage />
                </Suspense>
              }
            />
          </Route>
          <Route element={<RequireAdmin />}>
            <Route path="admin/members" element={<MembersPage />} />
            <Route path="admin/companies/new" element={<AddCompanyPage />} />
            <Route path="admin/companies/:companyId/users" element={<CompanyUsersPage />} />
            <Route path="admin/companies/:companyId/usage" element={<CompanyUsagePage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
