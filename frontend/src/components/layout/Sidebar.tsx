import React, { useState } from "react"
import { useNavigate, useParams, Link, useLocation } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Folder,
  Plus,
  MessageSquare,
  Settings,
  Files,
  Sparkles,
  Shield,
  LogOut,
  ChevronDown,
  FolderClosed,
  PlusCircle,
  Database
} from "lucide-react"

import { workspaceApi, collectionApi, authApi } from "../../lib/api"
import { cn } from "../../lib/utils"

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const queryClient = useQueryClient()
  
  const [workspaceDropdownOpen, setWorkspaceDropdownOpen] = useState(false)
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false)
  const [showCreateCollectionModal, setShowCreateCollectionModal] = useState(false)
  
  const [newWorkspaceName, setNewWorkspaceName] = useState("")
  const [newCollectionName, setNewCollectionName] = useState("")

  // 1. Fetch User Profile
  const { data: meRes } = useQuery({
    queryKey: ["me"],
    queryFn: authApi.getMe,
    select: (res) => res.data
  })

  // 2. Fetch Workspaces
  const { data: workspaces = [] } = useQuery({
    queryKey: ["workspaces"],
    queryFn: workspaceApi.listAll,
    select: (res) => res.data
  })

  const activeWorkspace = workspaces.find((w: any) => w.id === workspaceId) || workspaces[0]

  // 3. Fetch Collections for the active workspace
  const { data: collections = [] } = useQuery({
    queryKey: ["collections", activeWorkspace?.id],
    queryFn: () => collectionApi.list(activeWorkspace.id),
    enabled: !!activeWorkspace?.id,
    select: (res) => res.data
  })

  // 4. Create Workspace Mutation
  const createWorkspaceMutation = useMutation({
    mutationFn: (name: string) => {
      // In register_user, we created a default organization. We fetch the first organization from user profile
      const defaultOrgId = meRes?.id // Placeholder, actually we can create organization or extract org details
      // Let's resolve the user's organization.
      // Wait, we can fetch organizations the user is mapped to!
      // In database, a superuser can get list or user can list organizations.
      // Let's call api to get user organizations. In api.ts: `adminApi.listOrgs()` or look up.
      // Better yet: we can query User profile memberships! Let's check user relationship: `organizations`
      // Wait, user profile /auth/me returns UserResponse which does not have organizations.
      // But we can add a simple backend route or extract orgId from activeWorkspace!
      // Yes! Since activeWorkspace has "organization_id", we can read organization_id from activeWorkspace!
      const orgId = activeWorkspace?.organization_id
      return workspaceApi.create(orgId, {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
      })
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] })
      setNewWorkspaceName("")
      setShowCreateWorkspaceModal(false)
      // Navigate to new workspace
      navigate(`/workspaces/${res.data.id}`)
    }
  })

  // 5. Create Collection Mutation
  const createCollectionMutation = useMutation({
    mutationFn: (name: string) => {
      return collectionApi.create(activeWorkspace.id, {
        name,
        workspace_id: activeWorkspace.id
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections", activeWorkspace?.id] })
      setNewCollectionName("")
      setShowCreateCollectionModal(false)
    }
  })

  const handleLogout = () => {
    localStorage.removeItem("token")
    navigate("/auth")
  }

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newWorkspaceName.trim()) return
    createWorkspaceMutation.mutate(newWorkspaceName)
  }

  const handleCreateCollection = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCollectionName.trim()) return
    createCollectionMutation.mutate(newCollectionName)
  }

  // Active path checking helpers
  const isActive = (path: string) => location.pathname.includes(path)

  return (
    <aside className="w-64 border-r border-border glass-panel flex flex-col h-screen overflow-hidden text-sm">
      {/* Platform Branding Logo */}
      <div className="p-6 border-b border-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-primary to-purple-600 flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
          D
        </div>
        <div>
          <span className="font-bold tracking-tight text-white block text-base">DocMind AI</span>
          <span className="text-xs text-muted-foreground">Knowledge Platform</span>
        </div>
      </div>

      {/* Workspace Selector Dropdown */}
      <div className="p-4 border-b border-border relative">
        <button
          onClick={() => setWorkspaceDropdownOpen(!workspaceDropdownOpen)}
          className="w-full flex items-center justify-between p-2.5 rounded-lg border border-border hover:bg-secondary/40 text-left text-white bg-secondary/10 transition-colors"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <Database className="w-4 h-4 text-primary shrink-0" />
            <span className="font-medium truncate">{activeWorkspace?.name || "Select Workspace"}</span>
          </div>
          <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform duration-200", workspaceDropdownOpen && "rotate-180")} />
        </button>

        {/* Dropdown Menu */}
        {workspaceDropdownOpen && (
          <div className="absolute top-16 left-4 right-4 z-50 rounded-lg border border-border bg-card p-1 shadow-lg shadow-black/50 animate-fade-in-up">
            <div className="max-h-48 overflow-y-auto">
              {workspaces.map((w: any) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setWorkspaceDropdownOpen(false)
                    navigate(`/workspaces/${w.id}`)
                  }}
                  className={cn(
                    "w-full text-left p-2 rounded-md hover:bg-secondary/50 truncate block",
                    w.id === activeWorkspace?.id ? "text-primary font-medium" : "text-muted-foreground"
                  )}
                >
                  {w.name}
                </button>
              ))}
            </div>
            <div className="border-t border-border mt-1 pt-1">
              <button
                onClick={() => {
                  setWorkspaceDropdownOpen(false)
                  setShowCreateWorkspaceModal(true)
                }}
                className="w-full flex items-center gap-2 p-2 rounded-md hover:bg-secondary/50 text-white font-medium text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Workspace
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar Navigation items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <div className="space-y-1.5">
          <Link
            to={`/workspaces/${activeWorkspace?.id || ""}/chat`}
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-lg font-medium transition-colors hover:text-white hover:bg-secondary/20",
              isActive("/chat") ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"
            )}
          >
            <MessageSquare className="w-4 h-4" />
            Ask RAG Chat
          </Link>
          <Link
            to={`/workspaces/${activeWorkspace?.id || ""}/documents`}
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-lg font-medium transition-colors hover:text-white hover:bg-secondary/20",
              isActive("/documents") ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"
            )}
          >
            <Files className="w-4 h-4" />
            Manage Files
          </Link>
          <Link
            to={`/workspaces/${activeWorkspace?.id || ""}/tools`}
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-lg font-medium transition-colors hover:text-white hover:bg-secondary/20",
              isActive("/tools") ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"
            )}
          >
            <Sparkles className="w-4 h-4" />
            AI Analytics Tools
          </Link>
          <Link
            to={`/workspaces/${activeWorkspace?.id || ""}/settings`}
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-lg font-medium transition-colors hover:text-white hover:bg-secondary/20",
              isActive("/settings") ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"
            )}
          >
            <Settings className="w-4 h-4" />
            Workspace Settings
          </Link>
        </div>

        {/* Collections (Folders) segment */}
        {activeWorkspace && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-2">
              <span>Collections</span>
              <button onClick={() => setShowCreateCollectionModal(true)} className="hover:text-white">
                <PlusCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            
            <div className="space-y-0.5 max-h-40 overflow-y-auto">
              {collections.map((col: any) => (
                <div
                  key={col.id}
                  className="flex items-center gap-2 p-2 rounded-md text-muted-foreground hover:text-white hover:bg-secondary/10 cursor-pointer"
                >
                  <FolderClosed className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
                  <span className="truncate">{col.name}</span>
                </div>
              ))}
              {collections.length === 0 && (
                <span className="text-xs text-muted-foreground/60 block px-2 py-1">No collections. Click + to add.</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Profile Actions */}
      <div className="p-4 border-t border-border bg-black/20 flex flex-col gap-2">
        {meRes?.is_superuser && (
          <Link
            to="/admin"
            className={cn(
              "flex items-center gap-2 p-2 rounded-lg font-medium text-xs hover:bg-secondary/30 transition-colors",
              isActive("/admin") ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-white"
            )}
          >
            <Shield className="w-4 h-4" />
            Platform Admin
          </Link>
        )}
        <div className="flex items-center justify-between p-2">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold text-white uppercase border border-border">
              {meRes?.full_name?.slice(0, 2) || "U"}
            </div>
            <div className="overflow-hidden">
              <span className="font-semibold text-white block truncate leading-tight">{meRes?.full_name}</span>
              <span className="text-[10px] text-muted-foreground block truncate">{meRes?.email}</span>
            </div>
          </div>
          <button onClick={handleLogout} className="text-muted-foreground hover:text-red-400 p-1.5 rounded-md hover:bg-secondary/30 transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Modals structures */}
      {/* 1. Create Workspace Modal */}
      {showCreateWorkspaceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateWorkspace} className="bg-card border border-border rounded-xl p-6 w-full max-w-sm space-y-4 shadow-xl">
            <h3 className="font-bold text-lg text-white">Create New Workspace</h3>
            <input
              type="text"
              placeholder="e.g., Hospital Workspace"
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              className="w-full bg-secondary/50 border border-border rounded-lg p-2.5 text-white outline-none focus:border-primary"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowCreateWorkspaceModal(false)}
                className="px-4 py-2 rounded-lg border border-border hover:bg-secondary/30 text-muted-foreground text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createWorkspaceMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-foreground text-white font-medium text-xs disabled:opacity-50"
              >
                {createWorkspaceMutation.isPending ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Create Collection Modal */}
      {showCreateCollectionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateCollection} className="bg-card border border-border rounded-xl p-6 w-full max-w-sm space-y-4 shadow-xl">
            <h3 className="font-bold text-lg text-white">Create New Collection</h3>
            <input
              type="text"
              placeholder="e.g., HR Guidelines"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              className="w-full bg-secondary/50 border border-border rounded-lg p-2.5 text-white outline-none focus:border-primary"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowCreateCollectionModal(false)}
                className="px-4 py-2 rounded-lg border border-border hover:bg-secondary/30 text-muted-foreground text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createCollectionMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-foreground text-white font-medium text-xs disabled:opacity-50"
              >
                {createCollectionMutation.isPending ? "Creating..." : "Create Collection"}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  )
}
