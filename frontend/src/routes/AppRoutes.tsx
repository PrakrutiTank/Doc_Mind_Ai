import React from "react"
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"

import AuthPage from "../features/auth/AuthPage"
import AppLayout from "../components/layout/AppLayout"
import WorkspaceDashboard from "../features/workspaces/WorkspaceDashboard"
import ChatContainer from "../features/chat/ChatContainer"
import DocumentManager from "../features/documents/DocumentManager"
import AIToolsPage from "../features/ai-tools/AIToolsPage"
import SettingsPage from "../features/settings/SettingsPage"
import AdminDashboard from "../features/admin/AdminDashboard"


// Helper component to guard private routes
const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = !!localStorage.getItem("token")
  return isAuthenticated ? <>{children}</> : <Navigate to="/auth" replace />
}

// Helper component to redirect authenticated users away from signup screen
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = !!localStorage.getItem("token")
  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Authentication page */}
        <Route
          path="/auth"
          element={
            <PublicRoute>
              <AuthPage />
            </PublicRoute>
          }
        />

        {/* Private Dashboard Shell routes */}
        <Route
          path="/"
          element={
            <PrivateRoute>
              <AppLayout />
            </PrivateRoute>
          }
        >
          {/* Main workspace onboarding landing */}
          <Route index element={<WorkspaceDashboard />} />
          
          {/* Workspace specific features */}
          <Route path="workspaces/:workspaceId" element={<WorkspaceDashboard />} />
          <Route path="workspaces/:workspaceId/documents" element={<DocumentManager />} />
          <Route path="workspaces/:workspaceId/chat" element={<ChatContainer />} />
          <Route path="workspaces/:workspaceId/chat/:sessionId" element={<ChatContainer />} />
          <Route path="workspaces/:workspaceId/tools" element={<AIToolsPage />} />
          <Route path="workspaces/:workspaceId/settings" element={<SettingsPage />} />
          
          {/* SaaS Admin controls */}
          <Route path="admin" element={<AdminDashboard />} />
        </Route>

        {/* Fallback redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
