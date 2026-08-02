import React, { useState, useEffect } from "react"
import { useParams } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Settings, Sliders, Cpu, Save, Sparkles, CheckCircle2 } from "lucide-react"

import { workspaceApi } from "../../lib/api"

export default function SettingsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const queryClient = useQueryClient()

  // Form states
  const [llmProvider, setLlmProvider] = useState("openai")
  const [llmModel, setLlmModel] = useState("gpt-4o-mini")
  const [embeddingModel, setEmbeddingModel] = useState("all-MiniLM-L6-v2")
  const [chunkSize, setChunkSize] = useState(1000)
  const [chunkOverlap, setChunkOverlap] = useState(200)
  const [topK, setTopK] = useState(4)
  const [temperature, setTemperature] = useState(0.0)
  
  const [successMsg, setSuccessMsg] = useState("")

  // 1. Fetch Workspace Settings
  const { data: settingsRes, isLoading } = useQuery({
    queryKey: ["workspace-settings", workspaceId],
    queryFn: () => workspaceApi.getSettings(workspaceId || ""),
    enabled: !!workspaceId,
  })

  // Synchronize form states with loaded values
  useEffect(() => {
    if (settingsRes && settingsRes.data) {
      const s = settingsRes.data
      setLlmProvider(s.llm_provider)
      setLlmModel(s.llm_model)
      setEmbeddingModel(s.embedding_model)
      setChunkSize(s.chunk_size)
      setChunkOverlap(s.chunk_overlap)
      setTopK(s.top_k)
      setTemperature(s.temperature)
    }
    setSuccessMsg("")
  }, [settingsRes, workspaceId])

  // 2. Update Settings Mutation
  const updateSettingsMutation = useMutation({
    mutationFn: (data: any) => workspaceApi.updateSettings(workspaceId || "", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-settings", workspaceId] })
      setSuccessMsg("Settings updated successfully!")
      setTimeout(() => setSuccessMsg(""), 3000)
    },
    onError: (err: any) => {
      alert(err.response?.data?.detail || "Failed to update configurations.")
    }
  })

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    updateSettingsMutation.mutate({
      llm_provider: llmProvider,
      llm_model: llmModel,
      embedding_model: embeddingModel,
      chunk_size: chunkSize,
      chunk_overlap: chunkOverlap,
      top_k: topK,
      temperature: temperature
    })
  }

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[300px]">
        <div className="w-6 h-6 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-8 max-w-4xl mx-auto animate-fade-in-up text-xs">
      
      {/* Title Header */}
      <div className="border-b border-border/60 pb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" />
            Workspace Settings
          </h1>
          <p className="text-muted-foreground text-xs mt-1">
            Configure default LLM models, temperatures, and chunking parameters for this workspace's RAG pipeline.
          </p>
        </div>
      </div>

      {/* Success banner */}
      {successMsg && (
        <div className="w-full bg-emerald-950/40 border border-emerald-500/20 text-emerald-300 p-3 rounded-lg flex items-center gap-2.5 mb-5 text-xs animate-fade-in-up">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        
        {/* Left Side: Model settings */}
        <div className="glass-panel p-6 rounded-xl border border-white/5 space-y-5">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-border/60 pb-3">
            <Cpu className="w-4 h-4 text-primary" />
            Model Configurations
          </h3>

          {/* LLM Provider */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-semibold">LLM Provider</label>
            <select
              value={llmProvider}
              onChange={(e) => {
                setLlmProvider(e.target.value)
                if (e.target.value === "groq") {
                  setLlmModel("llama-3.1-70b-versatile")
                } else if (e.target.value === "openai") {
                  setLlmModel("gpt-4o-mini")
                } else {
                  setLlmModel("llama3")
                }
              }}
              className="w-full bg-secondary/35 border border-border text-white px-4 py-2.5 rounded-lg outline-none cursor-pointer text-xs"
            >
              <option value="groq" className="bg-card">Groq Cloud (Free API)</option>
              <option value="openai" className="bg-card">OpenAI API</option>
              <option value="ollama" className="bg-card">Ollama (Local Endpoint)</option>
            </select>
          </div>

          {/* LLM Model Name */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-semibold">LLM Model Name</label>
            {llmProvider === "groq" ? (
              <select
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                className="w-full bg-secondary/35 border border-border text-white px-4 py-2.5 rounded-lg outline-none cursor-pointer text-xs"
              >
                <option value="llama-3.1-70b-versatile" className="bg-card">llama-3.1-70b-versatile (Recommended)</option>
                <option value="llama-3.1-8b-instant" className="bg-card">llama-3.1-8b-instant</option>
                <option value="mixtral-8x7b-32768" className="bg-card">mixtral-8x7b-32768</option>
                <option value="gemma2-9b-it" className="bg-card">gemma2-9b-it</option>
              </select>
            ) : llmProvider === "openai" ? (
              <select
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                className="w-full bg-secondary/35 border border-border text-white px-4 py-2.5 rounded-lg outline-none cursor-pointer text-xs"
              >
                <option value="gpt-4o-mini" className="bg-card">gpt-4o-mini (Recommended)</option>
                <option value="gpt-4o" className="bg-card">gpt-4o</option>
                <option value="gpt-3.5-turbo" className="bg-card">gpt-3.5-turbo</option>
              </select>
            ) : (
              <input
                type="text"
                placeholder="e.g. llama3, mistral, codellama"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                className="w-full bg-secondary/20 border border-border rounded-lg p-2.5 text-white outline-none focus:border-primary text-xs"
              />
            )}
          </div>

          {/* Embedding Model */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-semibold">Embedding Model</label>
            <input
              type="text"
              placeholder="e.g. all-MiniLM-L6-v2, text-embedding-3-small"
              value={embeddingModel}
              onChange={(e) => setEmbeddingModel(e.target.value)}
              className="w-full bg-secondary/20 border border-border rounded-lg p-2.5 text-white outline-none focus:border-primary text-xs"
            />
          </div>
        </div>

        {/* Right Side: RAG & Tuning settings */}
        <div className="glass-panel p-6 rounded-xl border border-white/5 space-y-5">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-border/60 pb-3">
            <Sliders className="w-4 h-4 text-violet-400" />
            RAG Pipeline Tuning
          </h3>

          {/* Chunk Size */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs text-muted-foreground font-semibold">Chunk Size</label>
              <span className="text-primary font-bold text-xs">{chunkSize} chars</span>
            </div>
            <input
              type="range"
              min={100}
              max={5000}
              step={100}
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>

          {/* Chunk Overlap */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs text-muted-foreground font-semibold">Chunk Overlap</label>
              <span className="text-primary font-bold text-xs">{chunkOverlap} chars</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              step={50}
              value={chunkOverlap}
              onChange={(e) => setChunkOverlap(Number(e.target.value))}
              className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>

          {/* Top-K Retrieval */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs text-muted-foreground font-semibold">Top-K Retrieval</label>
              <span className="text-primary font-bold text-xs">{topK} chunks</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs text-muted-foreground font-semibold">Temperature</label>
              <span className="text-primary font-bold text-xs">{temperature.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.0}
              max={2.0}
              step={0.1}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>
        </div>

        {/* Form Submit wrapper */}
        <div className="md:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={updateSettingsMutation.isPending}
            className="flex items-center gap-2 bg-primary hover:bg-primary/95 text-white font-semibold py-2.5 px-6 rounded-lg text-xs shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
          >
            <Save className="w-4 h-4" />
            {updateSettingsMutation.isPending ? "Saving..." : "Save Configuration"}
          </button>
        </div>

      </form>
    </div>
  )
}
