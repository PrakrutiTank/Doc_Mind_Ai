import React, { useState } from "react"
import { useParams } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  UploadCloud,
  FileText,
  Trash2,
  Download,
  History,
  FolderClosed,
  PlusCircle,
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronDown
} from "lucide-react"

import { documentApi, collectionApi, workspaceApi } from "../../lib/api"

export default function DocumentManager() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const queryClient = useQueryClient()

  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("all")
  const [ocrEnabled, setOcrEnabled] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  
  // Versions Modal States
  const [activeVersionDocId, setActiveVersionDocId] = useState<string | null>(null)
  const [showVersionModal, setShowVersionModal] = useState(false)

  // 1. Fetch Collections
  const { data: collections = [] } = useQuery({
    queryKey: ["collections", workspaceId],
    queryFn: () => collectionApi.list(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 2. Fetch Documents (filtered by selected collection or listing all)
  const { data: documents = [], isLoading } = useQuery({
    queryKey: ["documents", workspaceId, selectedCollectionId],
    queryFn: () => {
      if (selectedCollectionId === "all") {
        return documentApi.listByWorkspace(workspaceId || "")
      } else {
        return documentApi.listByCollection(selectedCollectionId)
      }
    },
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // 3. Fetch Versions of selected document
  const { data: versions = [] } = useQuery({
    queryKey: ["document-versions", activeVersionDocId],
    queryFn: () => documentApi.listVersions(activeVersionDocId || ""),
    enabled: !!activeVersionDocId && showVersionModal,
    select: (res) => res.data
  })

  // ==========================================
  // Mutations
  // ==========================================

  // Upload Mutation
  const uploadMutation = useMutation({
    mutationFn: ({ colId, file }: { colId: string; file: File }) => {
      return documentApi.upload(colId, file, ocrEnabled)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents", workspaceId] })
      queryClient.invalidateQueries({ queryKey: ["collections", workspaceId] })
    }
  })

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents", workspaceId] })
      queryClient.invalidateQueries({ queryKey: ["collections", workspaceId] })
    }
  })

  // ==========================================
  // Event Handlers
  // ==========================================

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    // Fallback collection to upload to
    const targetColId = selectedCollectionId !== "all" 
      ? selectedCollectionId 
      : collections[0]?.id

    if (!targetColId) {
      alert("Please create at least one collection folder in the sidebar before uploading.")
      return
    }

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const files = Array.from(e.dataTransfer.files)
      files.forEach((file) => {
        uploadMutation.mutate({ colId: targetColId, file })
      })
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetColId = selectedCollectionId !== "all" 
      ? selectedCollectionId 
      : collections[0]?.id

    if (!targetColId) {
      alert("Please create at least one collection folder in the sidebar before uploading.")
      return
    }

    if (e.target.files && e.target.files[0]) {
      const files = Array.from(e.target.files)
      files.forEach((file) => {
        uploadMutation.mutate({ colId: targetColId, file })
      })
    }
  }

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this document? All vector indices and files will be permanently purged.")) {
      deleteMutation.mutate(id)
    }
  }

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  return (
    <div className="p-8 space-y-8 max-w-6xl mx-auto animate-fade-in-up">
      {/* Title Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Document Manager</h1>
        <p className="text-muted-foreground text-xs mt-1">
          Upload and index documents. View processing statuses and download raw files.
        </p>
      </div>

      {/* Grid: Upload Zone on Left, File Listing on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Upload Column */}
        <div className="space-y-6">
          <div className="glass-panel p-6 rounded-xl border border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-white">Upload Documents</h3>
            
            {/* Drag and Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer transition-all ${
                dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 bg-secondary/5"
              }`}
            >
              <input
                type="file"
                multiple
                id="file-upload"
                onChange={handleFileInput}
                className="hidden"
              />
              <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center">
                <UploadCloud className="w-10 h-10 text-muted-foreground mb-3 group-hover:text-white" />
                <span className="text-xs font-semibold text-white block">Drag & Drop files here</span>
                <span className="text-[10px] text-muted-foreground block mt-1">or click to browse local files</span>
              </label>
            </div>

            {/* OCR configuration toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/15">
              <div className="text-left">
                <span className="text-xs font-semibold text-white block">Enable OCR Scanning</span>
                <span className="text-[10px] text-muted-foreground block mt-0.5">Use optical character reader for scans/images</span>
              </div>
              <button
                onClick={() => setOcrEnabled(!ocrEnabled)}
                className={`w-10 h-6 rounded-full p-1 transition-colors duration-200 outline-none ${
                  ocrEnabled ? "bg-primary" : "bg-secondary"
                }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-md transition-transform duration-200 ${
                    ocrEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* File Listing Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-xl border border-white/5 space-y-4">
            {/* Collection Filter tab links */}
            <div className="flex justify-between items-center border-b border-border/60 pb-3">
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedCollectionId("all")}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${
                    selectedCollectionId === "all"
                      ? "bg-primary/10 text-primary border-primary/20"
                      : "text-muted-foreground border-transparent hover:text-white"
                  }`}
                >
                  All Collections
                </button>
                {collections.map((col: any) => (
                  <button
                    key={col.id}
                    onClick={() => setSelectedCollectionId(col.id)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${
                      selectedCollectionId === col.id
                        ? "bg-primary/10 text-primary border-primary/20"
                        : "text-muted-foreground border-transparent hover:text-white"
                    }`}
                  >
                    {col.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Documents Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Size</th>
                    <th className="pb-3">Version</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-muted-foreground">
                  {documents.map((doc: any) => (
                    <tr key={doc.id} className="hover:bg-secondary/5 transition-colors">
                      <td className="py-3 font-semibold text-white flex items-center gap-2 max-w-[200px] truncate">
                        <FileText className="w-4 h-4 text-muted-foreground/60 shrink-0" />
                        <span className="truncate">{doc.name}</span>
                      </td>
                      <td className="py-3">{formatSize(doc.size)}</td>
                      <td className="py-3">
                        <button
                          onClick={() => {
                            setActiveVersionDocId(doc.id)
                            setShowVersionModal(true)
                          }}
                          className="flex items-center gap-1 hover:text-primary font-semibold text-[10px] bg-secondary/30 px-2 py-0.5 rounded border border-border"
                        >
                          v{doc.version}
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </td>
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
                              <span className="text-amber-400 font-medium">Parsing</span>
                            </>
                          )}
                          {doc.status === "pending" && (
                            <>
                              <Clock className="w-3.5 h-3.5 text-blue-400 animate-pulse shrink-0" />
                              <span className="text-blue-400 font-medium">Pending</span>
                            </>
                          )}
                          {doc.status === "failed" && (
                            <span className="flex items-center gap-1.5" title={doc.error_message || "Ingestion failed"}>
                              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                              <span className="text-red-400 font-medium">Failed</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right space-x-1.5">
                        <a
                          href={documentApi.downloadUrl(doc.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-border bg-secondary/15 hover:bg-secondary/40 text-muted-foreground hover:text-white"
                          title="Download document file"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="p-1.5 rounded-lg border border-red-500/10 hover:border-red-500/30 bg-red-950/5 hover:bg-red-950/40 text-red-400/80 hover:text-red-400"
                          title="Delete document file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {documents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-muted-foreground/60">
                        {isLoading ? "Fetching documents list..." : "No documents found in this directory. Drag files to upload."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Version History Modal */}
      {showVersionModal && activeVersionDocId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-border/60 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Version Archive
              </h3>
              <button onClick={() => setShowVersionModal(false)} className="text-muted-foreground hover:text-white text-xs">
                Close
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {versions.map((ver: any) => (
                <div key={ver.id} className="flex justify-between items-center p-3 rounded-lg border border-border bg-secondary/5 text-xs text-muted-foreground">
                  <div className="space-y-1">
                    <span className="font-bold text-white block text-xs">Version {ver.version_number}</span>
                    <span className="text-[10px] text-muted-foreground block">Size: {formatSize(ver.size)}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground font-medium block">
                    {new Date(ver.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
              {versions.length === 0 && (
                <span className="text-xs text-muted-foreground block py-4 text-center">No older versions archived.</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
