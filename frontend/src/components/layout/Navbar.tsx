import React, { useEffect, useState } from "react"
import { useLocation, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Sun, Moon, Bell, ChevronRight, Menu } from "lucide-react"

import { workspaceApi } from "../../lib/api"

export default function Navbar() {
  const location = useLocation()
  const { workspaceId } = useParams<{ workspaceId: string }>()
  
  // Theme state: defaults to dark (false for isLight)
  const [isLight, setIsLight] = useState(() => {
    return document.documentElement.classList.contains("light")
  })

  // 1. Fetch active workspace name
  const { data: workspace } = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => workspaceApi.get(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // Synchronize theme changes with document classes
  useEffect(() => {
    if (isLight) {
      document.documentElement.classList.add("light")
      document.documentElement.classList.remove("dark")
    } else {
      document.documentElement.classList.add("dark")
      document.documentElement.classList.remove("light")
    }
  }, [isLight])

  // Resolve breadcrumbs segment title based on URL parameters
  const getPageTitle = () => {
    const path = location.pathname
    if (path.includes("/chat")) return "RAG Q&A Assistant"
    if (path.includes("/documents")) return "Document Storage"
    if (path.includes("/tools")) return "AI Analysis Panel"
    if (path.includes("/settings")) return "Workspace Configurations"
    if (path.includes("/admin")) return "Platform Admin Metrics"
    return "Workspace Dashboard"
  }

  return (
    <header className="h-16 border-b border-border bg-background/30 backdrop-blur-md flex items-center justify-between px-6 z-10 shrink-0">
      {/* Breadcrumb Path indicators */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span>DocMind AI</span>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-white font-medium">{workspace?.name || "Global Workspace"}</span>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-primary font-semibold">{getPageTitle()}</span>
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-4 text-muted-foreground">
        {/* Toggle Theme Control */}
        <button
          onClick={() => setIsLight(!isLight)}
          className="p-2 rounded-lg hover:bg-secondary/40 hover:text-white transition-colors border border-border bg-secondary/10"
          title="Toggle color theme"
        >
          {isLight ? <Moon className="w-4 h-4 text-violet-400" /> : <Sun className="w-4 h-4 text-yellow-400" />}
        </button>

        {/* Notifications Icon (Mock placeholder) */}
        <button className="p-2 rounded-lg hover:bg-secondary/40 hover:text-white transition-colors border border-border bg-secondary/10 relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-primary" />
        </button>
      </div>
    </header>
  )
}
