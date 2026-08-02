import React from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  Files,
  FolderOpen,
  MessageSquare,
  Sparkles,
  ArrowRight,
  UploadCloud,
  Settings,
  HelpCircle,
  AlertCircle,
  CheckCircle2,
  Clock
} from "lucide-react"

import { workspaceApi, collectionApi, documentApi, chatApi } from "../../lib/api"

export default function WorkspaceDashboard() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()

  // 1. Fetch Workspace Profile
  const { data: workspace } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => workspaceApi.get(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 2. Fetch Collections list
  const { data: collections = [] } = useQuery({
    queryKey: ["collections", workspaceId],
    queryFn: () => collectionApi.list(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 3. Fetch Documents inside the workspace
  const { data: documents = [] } = useQuery({
    queryKey: ["documents", workspaceId],
    queryFn: () => documentApi.listByWorkspace(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 4. Fetch Conversations count
  const { data: chats = [] } = useQuery({
    queryKey: ["chats", workspaceId],
    queryFn: () => chatApi.listSessions(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // Calculations
  const totalStorageBytes = documents.reduce((sum: number, doc: any) => sum + doc.size, 0)
  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  // Get most recent 5 documents
  const recentDocs = [...documents]
    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5)

  return (
    <div className="p-8 space-y-8 max-w-6xl mx-auto animate-fade-in-up">
      {/* Dashboard Welcome Banners */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border/60 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">{workspace?.name || "Workspace Home"}</h1>
          <p className="text-muted-foreground text-sm mt-1.5">
            Query collections, extract structural takeaways, and chat with your documents using RAG.
          </p>
        </div>
        <Link
          to={`/workspaces/${workspaceId}/chat`}
          className="flex items-center gap-2 bg-primary hover:bg-primary/95 text-white font-medium text-xs px-4 py-2.5 rounded-lg shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
        >
          <MessageSquare className="w-4 h-4" />
          Start Chat Session
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Stats Counter Grids */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Documents */}
        <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
            <Files className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-medium block">Total Files</span>
            <span className="text-2xl font-bold text-white block mt-0.5">{documents.length}</span>
          </div>
        </div>

        {/* Total Collections */}
        <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center border border-violet-500/20">
            <FolderOpen className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-medium block">Collections</span>
            <span className="text-2xl font-bold text-white block mt-0.5">{collections.length}</span>
          </div>
        </div>

        {/* Active Chats */}
        <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-pink-500/10 flex items-center justify-center border border-pink-500/20">
            <MessageSquare className="w-5 h-5 text-pink-400" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-medium block">Conversations</span>
            <span className="text-2xl font-bold text-white block mt-0.5">{chats.length}</span>
          </div>
        </div>

        {/* Index Storage Size */}
        <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
            <Files className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-medium block">Index Capacity</span>
            <span className="text-xl font-bold text-white block mt-0.5 truncate">{formatSize(totalStorageBytes)}</span>
          </div>
        </div>
      </div>

      {/* Main Column grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left main: Quick actions & collections */}
        <div className="lg:col-span-2 space-y-8">
          {/* Quick Actions Panel */}
          <div className="glass-panel rounded-xl p-6 border border-white/5 space-y-4">
            <h3 className="text-base font-bold text-white">Quick Actions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                to={`/workspaces/${workspaceId}/documents`}
                className="flex items-center justify-between p-4 rounded-lg border border-border bg-secondary/5 hover:bg-secondary/20 hover:border-primary/30 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <UploadCloud className="w-5 h-5 text-primary" />
                  <div className="text-left">
                    <span className="font-semibold text-white block text-sm">Upload Documents</span>
                    <span className="text-xs text-muted-foreground">Add PDFs, docx, CSV files</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-white transition-colors" />
              </Link>

              <Link
                to={`/workspaces/${workspaceId}/tools`}
                className="flex items-center justify-between p-4 rounded-lg border border-border bg-secondary/5 hover:bg-secondary/20 hover:border-primary/30 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <div className="text-left">
                    <span className="font-semibold text-white block text-sm">AI Analytics Tools</span>
                    <span className="text-xs text-muted-foreground">Summaries, FAQs, and Quizzes</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-white transition-colors" />
              </Link>
            </div>
          </div>

          {/* Recent Uploads Table */}
          <div className="glass-panel rounded-xl p-6 border border-white/5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white">Recent Uploads</h3>
              <Link to={`/workspaces/${workspaceId}/documents`} className="text-xs text-primary hover:underline">
                View all files
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Size</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-muted-foreground">
                  {recentDocs.map((doc: any) => (
                    <tr key={doc.id} className="hover:bg-secondary/5 transition-colors">
                      <td className="py-3 font-medium text-white truncate max-w-[180px]">{doc.name}</td>
                      <td className="py-3 uppercase text-[10px]">{doc.file_type}</td>
                      <td className="py-3">{formatSize(doc.size)}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-1.5">
                          {doc.status === "completed" && (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span className="text-emerald-400 font-medium">Ready</span>
                            </>
                          )}
                          {doc.status === "processing" && (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                              <span className="text-amber-400 font-medium">Indexing</span>
                            </>
                          )}
                          {doc.status === "pending" && (
                            <>
                              <Clock className="w-3.5 h-3.5 text-blue-400 animate-pulse shrink-0" />
                              <span className="text-blue-400 font-medium">Queued</span>
                            </>
                          )}
                          {doc.status === "failed" && (
                            <span className="flex items-center gap-1.5" title={doc.error_message || "Ingestion failed"}>
                              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                              <span className="text-red-400 font-medium">Error</span>
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {recentDocs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-muted-foreground/60">
                        No files uploaded to this workspace yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right side: Collection listing */}
        <div className="space-y-6">
          <div className="glass-panel rounded-xl p-6 border border-white/5 space-y-4">
            <h3 className="text-base font-bold text-white">Collections Breakdown</h3>
            <div className="space-y-2">
              {collections.map((col: any) => {
                // Count documents in this collection
                const colDocs = documents.filter((d: any) => d.collection_id === col.id)
                return (
                  <div
                    key={col.id}
                    className="flex justify-between items-center p-3 rounded-lg border border-border bg-secondary/5 hover:bg-secondary/15 transition-all"
                  >
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-violet-400" />
                      <span className="font-medium text-white text-xs">{col.name}</span>
                    </div>
                    <span className="text-[10px] bg-secondary/40 border border-border px-2 py-0.5 rounded-full text-muted-foreground font-semibold">
                      {colDocs.length} files
                    </span>
                  </div>
                )
              })}
              {collections.length === 0 && (
                <div className="py-6 text-center text-xs text-muted-foreground/60">
                  No active collections in this workspace.
                </div>
              )}
            </div>
          </div>

          {/* Quick Help Card */}
          <div className="glass-panel rounded-xl p-6 border border-white/5 space-y-3 bg-gradient-to-tr from-[#121225]/40 to-[#0e0e1a]/40">
            <div className="flex items-center gap-2 text-primary">
              <HelpCircle className="w-4 h-4" />
              <span className="font-bold text-white text-xs">How it works</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Upload documents inside structured collections. DocMind AI extracts and partitions the texts, generating vector representations. Ask questions in real-time Q&A chats, and cite references.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
