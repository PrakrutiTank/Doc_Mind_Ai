import React, { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Users,
  ShieldAlert,
  HardDrive,
  Files,
  Building,
  Activity,
  History,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Cpu
} from "lucide-react"

import { adminApi } from "../../lib/api"
import { cn } from "../../lib/utils"

type AdminTab = "stats" | "users" | "organizations" | "uploads"

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>("stats")

  // 1. Fetch System-wide Stats
  const { data: stats, isLoading: isLoadingStats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: adminApi.getStats,
    select: (res) => res.data
  })

  // 2. Fetch Users
  const { data: users = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ["admin-users"],
    queryFn: adminApi.listUsers,
    enabled: activeTab === "users",
    select: (res) => res.data
  })

  // 3. Fetch Organizations
  const { data: orgs = [], isLoading: isLoadingOrgs } = useQuery({
    queryKey: ["admin-orgs"],
    queryFn: adminApi.listOrgs,
    enabled: activeTab === "organizations",
    select: (res) => res.data
  })

  // 4. Fetch Recent Uploads
  const { data: uploads = [], isLoading: isLoadingUploads } = useQuery({
    queryKey: ["admin-uploads"],
    queryFn: adminApi.listRecentUploads,
    enabled: activeTab === "uploads",
    select: (res) => res.data
  })

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  return (
    <div className="p-8 space-y-8 max-w-6xl mx-auto animate-fade-in-up text-xs">
      
      {/* Title Header */}
      <div className="border-b border-border/60 pb-6">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-primary" />
          SaaS Admin Dashboard
        </h1>
        <p className="text-muted-foreground text-xs mt-1">
          Monitor system resource usage, storage capacity, tenant profiles, and API metrics.
        </p>
      </div>

      {/* Tabs list links */}
      <div className="flex border-b border-border/40 gap-2 pb-px">
        {(["stats", "users", "organizations", "uploads"] as AdminTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "font-bold px-4 py-2 border-b-2 transition-all capitalize -mb-px",
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-white"
            )}
          >
            {tab === "uploads" ? "Recent Uploads" : tab === "stats" ? "Performance Stats" : tab}
          </button>
        ))}
      </div>

      {/* Dynamic Viewports */}
      <div className="space-y-8">
        
        {/* A. System Stats Dashboard Tab */}
        {activeTab === "stats" && (
          <div className="space-y-8">
            {/* Counts grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Users */}
              <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
                <Users className="w-8 h-8 text-primary" />
                <div>
                  <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Total Users</span>
                  <span className="text-2xl font-bold text-white block mt-0.5">{stats?.users_count || 0}</span>
                </div>
              </div>

              {/* Total Organizations */}
              <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
                <Building className="w-8 h-8 text-violet-400" />
                <div>
                  <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Active Orgs</span>
                  <span className="text-2xl font-bold text-white block mt-0.5">{stats?.organizations_count || 0}</span>
                </div>
              </div>

              {/* Total Documents */}
              <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
                <Files className="w-8 h-8 text-pink-400" />
                <div>
                  <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Index Files</span>
                  <span className="text-2xl font-bold text-white block mt-0.5">{stats?.documents_count || 0}</span>
                </div>
              </div>

              {/* Storage capacity */}
              <div className="glass-panel p-5 rounded-xl border border-white/5 flex items-center gap-4">
                <HardDrive className="w-8 h-8 text-emerald-400" />
                <div>
                  <span className="text-[10px] text-muted-foreground font-semibold block uppercase">SaaS Storage</span>
                  <span className="text-xl font-bold text-white block mt-0.5 truncate">
                    {formatSize(stats?.total_storage_bytes || 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Performance metrics & chart simulation */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Performance logs */}
              <div className="lg:col-span-2 glass-panel p-6 rounded-xl border border-white/5 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  API Analytics & Operations
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-secondary/5 border border-border">
                    <span className="text-muted-foreground block text-[10px]">API Calls Today</span>
                    <span className="text-xl font-bold text-white block mt-1">{stats?.performance_metrics?.api_requests_today}</span>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/5 border border-border">
                    <span className="text-muted-foreground block text-[10px]">Avg Response Time</span>
                    <span className="text-xl font-bold text-white block mt-1">{stats?.performance_metrics?.average_response_time_ms} ms</span>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/5 border border-border">
                    <span className="text-muted-foreground block text-[10px]">Active Chat Sessions</span>
                    <span className="text-xl font-bold text-white block mt-1">{stats?.performance_metrics?.active_chat_sessions}</span>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/5 border border-border">
                    <span className="text-muted-foreground block text-[10px]">Est. Token Ingestion</span>
                    <span className="text-xl font-bold text-white block mt-1">{stats?.performance_metrics?.estimated_token_usage_tokens} tokens</span>
                  </div>
                </div>
              </div>

              {/* Status metrics sidepanel */}
              <div className="glass-panel p-6 rounded-xl border border-white/5 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-violet-400" />
                  RAG Document Status
                </h3>
                <div className="space-y-3">
                  {stats?.processing_status_breakdown &&
                    Object.entries(stats.processing_status_breakdown).map(([statusKey, countVal]: any) => (
                      <div key={statusKey} className="flex justify-between items-center p-3 rounded-lg border border-border bg-secondary/5">
                        <span className="font-semibold text-white uppercase text-[10px]">{statusKey}</span>
                        <span className="bg-secondary/40 border border-border px-2.5 py-0.5 rounded-full text-muted-foreground font-semibold">
                          {countVal} files
                        </span>
                      </div>
                    ))}
                  {(!stats?.processing_status_breakdown || Object.keys(stats.processing_status_breakdown).length === 0) && (
                    <span className="text-muted-foreground/60 text-center block py-6">No files uploaded.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* B. Users List Tab */}
        {activeTab === "users" && (
          <div className="glass-panel rounded-xl p-6 border border-white/5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Email Address</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Privileges</th>
                    <th className="pb-3">Register Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-muted-foreground">
                  {users.map((u: any) => (
                    <tr key={u.id} className="hover:bg-secondary/5 transition-colors">
                      <td className="py-3 font-semibold text-white">{u.full_name || "N/A"}</td>
                      <td className="py-3">{u.email}</td>
                      <td className="py-3">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-semibold border",
                          u.is_active 
                            ? "bg-emerald-950/20 text-emerald-400 border-emerald-500/20" 
                            : "bg-red-950/20 text-red-400 border-red-500/20"
                        )}>
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-semibold border",
                          u.is_superuser 
                            ? "bg-violet-950/20 text-violet-400 border-violet-500/20" 
                            : "bg-secondary/40 text-muted-foreground border-border"
                        )}>
                          {u.is_superuser ? "Superuser" : "Standard"}
                        </span>
                      </td>
                      <td className="py-3">{new Date(u.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-muted-foreground/60">
                        {isLoadingUsers ? "Fetching user profiles..." : "No users registered."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* C. Organizations Tab */}
        {activeTab === "organizations" && (
          <div className="glass-panel rounded-xl p-6 border border-white/5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                    <th className="pb-3">Organization Name</th>
                    <th className="pb-3">Directory URL Slug</th>
                    <th className="pb-3">Tenant ID</th>
                    <th className="pb-3">Setup Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-muted-foreground">
                  {orgs.map((o: any) => (
                    <tr key={o.id} className="hover:bg-secondary/5 transition-colors">
                      <td className="py-3 font-semibold text-white flex items-center gap-2">
                        <Building className="w-4 h-4 text-muted-foreground/60" />
                        {o.name}
                      </td>
                      <td className="py-3 font-mono text-[10px] text-primary">{o.slug}</td>
                      <td className="py-3 font-mono text-[10px]">{o.id}</td>
                      <td className="py-3">{new Date(o.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                  {orgs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-muted-foreground/60">
                        {isLoadingOrgs ? "Fetching active organizations..." : "No active organizations found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* D. Recent Uploads Tab */}
        {activeTab === "uploads" && (
          <div className="glass-panel rounded-xl p-6 border border-white/5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                    <th className="pb-3">File Name</th>
                    <th className="pb-3">File Type</th>
                    <th className="pb-3">Size</th>
                    <th className="pb-3">Index Status</th>
                    <th className="pb-3">Upload Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-muted-foreground">
                  {uploads.map((doc: any) => (
                    <tr key={doc.id} className="hover:bg-secondary/5 transition-colors">
                      <td className="py-3 font-semibold text-white truncate max-w-[200px]">{doc.name}</td>
                      <td className="py-3 uppercase text-[10px]">{doc.file_type}</td>
                      <td className="py-3">{formatSize(doc.size)}</td>
                      <td className="py-3">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-semibold border uppercase",
                          doc.status === "completed" && "bg-emerald-950/20 text-emerald-400 border-emerald-500/20",
                          doc.status === "processing" && "bg-amber-950/20 text-amber-400 border-amber-500/20",
                          doc.status === "failed" && "bg-red-950/20 text-red-400 border-red-500/20",
                          doc.status === "pending" && "bg-secondary/40 text-muted-foreground border-border"
                        )}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="py-3">{new Date(doc.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {uploads.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-muted-foreground/60">
                        {isLoadingUploads ? "Loading uploads log..." : "No documents found on database records."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
