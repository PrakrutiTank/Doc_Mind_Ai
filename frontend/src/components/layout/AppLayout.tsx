import React, { useEffect } from "react"
import { Outlet, useNavigate, useParams, useLocation } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import Sidebar from "./Sidebar"
import Navbar from "./Navbar"
import { workspaceApi } from "../../lib/api"

export default function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { workspaceId } = useParams<{ workspaceId: string }>()

  // Fetch workspaces across the entire platform
  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["workspaces"],
    queryFn: workspaceApi.listAll,
    select: (res) => res.data,
  })

  // Polish: If logged in user opens "/" (with no active workspace context selected)
  // automatically redirect to their first workspace once loaded.
  useEffect(() => {
    if (isLoading) return

    const isRoot = location.pathname === "/"
    const hasNoWorkspaceInPath = !workspaceId

    if (workspaces.length > 0 && (isRoot || hasNoWorkspaceInPath)) {
      navigate(`/workspaces/${workspaces[0].id}`, { replace: true })
    }
  }, [workspaces, workspaceId, location.pathname, isLoading, navigate])

  if (isLoading) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-background text-sm gap-3">
        {/* Sleek aesthetic loader */}
        <div className="w-10 h-10 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
        <span className="text-muted-foreground font-medium animate-pulse">Initializing DocMind AI...</span>
      </div>
    )
  }

  return (
    <div className="w-screen h-screen flex overflow-hidden bg-background">
      {/* 1. Sidebar Navigation */}
      <Sidebar />

      {/* 2. Primary Page Layout Container */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Global Action Header */}
        <Navbar />

        {/* Dynamic Nested Route Content */}
        <main className="flex-1 overflow-y-auto bg-[#0a0a0f]/40 relative">
          {/* Outlet is where React Router injects sub-components (chat, docs, tools, admin) */}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
