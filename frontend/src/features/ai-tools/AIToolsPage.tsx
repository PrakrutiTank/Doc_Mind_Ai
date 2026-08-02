import React, { useState } from "react"
import { useParams } from "react-router-dom"
import { useQuery, useMutation } from "@tanstack/react-query"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  FileText,
  Sparkles,
  HelpCircle,
  BookOpen,
  ArrowLeftRight,
  Languages,
  BookMarked,
  Brain,
  HelpCircle as QuestionIcon,
  ChevronDown
} from "lucide-react"

import { aiApi, documentApi } from "../../lib/api"
import { cn } from "../../lib/utils"

type ToolType = "summarize" | "flashcards" | "quiz" | "compare" | "explain" | "translate" | "faqs"

export default function AIToolsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  
  const [selectedDocId, setSelectedDocId] = useState<string>("")
  const [activeTool, setActiveTool] = useState<ToolType>("summarize")
  
  // Results states
  const [summaryData, setSummaryData] = useState("")
  const [keyPointsData, setKeyPointsData] = useState("")
  const [flashcards, setFlashcards] = useState<any[]>([])
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({})
  const [quizQuestions, setQuizQuestions] = useState<any[]>([])
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, string>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [comparisonData, setComparisonData] = useState("")
  const [explanationData, setExplanationData] = useState("")
  const [translationData, setTranslationData] = useState("")
  const [faqs, setFaqs] = useState<any[]>([])

  // Input states for custom forms
  const [explainParagraphText, setExplainParagraphText] = useState("")
  const [targetCompareDocId, setTargetCompareDocId] = useState("")
  const [targetLanguage, setTargetLanguage] = useState("Spanish")
  
  const [isProcessing, setIsProcessing] = useState(false)

  // 1. Fetch Documents in Workspace for selection lists
  const { data: documents = [] } = useQuery({
    queryKey: ["documents", workspaceId],
    queryFn: () => documentApi.listByWorkspace(workspaceId || ""),
    enabled: !!workspaceId,
    select: (res) => res.data
  })

  // Select first document by default once loaded
  React.useEffect(() => {
    if (documents.length > 0 && !selectedDocId) {
      setSelectedDocId(documents[0].id)
    }
  }, [documents, selectedDocId])

  // ==========================================
  // Action Mutations
  // ==========================================

  const runToolMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDocId) return
      setIsProcessing(true)
      
      // Reset past tab results
      setSummaryData("")
      setFlashcards([])
      setQuizQuestions([])
      setComparisonData("")
      setExplanationData("")
      setTranslationData("")
      setFaqs([])
      setQuizSubmitted(false)
      setSelectedQuizAnswers({})

      if (activeTool === "summarize") {
        const sumRes = await aiApi.summarize(selectedDocId)
        setSummaryData(sumRes.data.summary)
      } else if (activeTool === "flashcards") {
        const flashRes = await aiApi.flashcards(selectedDocId)
        setFlashcards(flashRes.data.flashcards)
        setFlippedCards({})
      } else if (activeTool === "quiz") {
        const quizRes = await aiApi.quiz(selectedDocId)
        setQuizQuestions(quizRes.data.quiz)
      } else if (activeTool === "compare") {
        if (!targetCompareDocId) throw new Error("Please select a target document to compare.")
        const compRes = await aiApi.compare(selectedDocId, targetCompareDocId)
        setComparisonData(compRes.data.comparison)
      } else if (activeTool === "explain") {
        if (!explainParagraphText.trim()) throw new Error("Please paste a text paragraph to explain.")
        const expRes = await aiApi.explain(selectedDocId, explainParagraphText)
        setExplanationData(expRes.data.explanation)
      } else if (activeTool === "translate") {
        const transRes = await aiApi.translate(selectedDocId, targetLanguage)
        setTranslationData(transRes.data.translation)
      } else if (activeTool === "faqs") {
        const faqRes = await aiApi.faqs(selectedDocId)
        setFaqs(faqRes.data.faqs)
      }
    },
    onSuccess: () => {
      setIsProcessing(false)
    },
    onError: (err: any) => {
      setIsProcessing(false)
      alert(err.message || "AI Analysis operation failed.")
    }
  })

  const handleCardFlip = (index: number) => {
    setFlippedCards((prev) => ({
      ...prev,
      [index]: !prev[index]
    }))
  }

  const handleOptionSelect = (qIdx: number, option: string) => {
    if (quizSubmitted) return
    setSelectedQuizAnswers((prev) => ({
      ...prev,
      [qIdx]: option
    }))
  }

  const getQuizScore = () => {
    let score = 0
    quizQuestions.forEach((q, idx) => {
      if (selectedQuizAnswers[idx] === q.answer) score++
    })
    return score
  }

  return (
    <div className="p-8 space-y-8 max-w-6xl mx-auto animate-fade-in-up">
      {/* Title Header */}
      <div className="flex justify-between items-center border-b border-border/60 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            AI Analytics Panel
          </h1>
          <p className="text-muted-foreground text-xs mt-1">
            Execute summarizations, generate flashcards, compile FAQs, translate texts, or run file comparison tables.
          </p>
        </div>
      </div>

      {/* Grid selector layouts */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Configurations column */}
        <div className="glass-panel p-5 rounded-xl border border-white/5 space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-semibold">Select Source Document</label>
            <div className="relative">
              <select
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="w-full appearance-none bg-secondary/35 border border-border text-white px-4 py-2.5 rounded-lg outline-none cursor-pointer text-xs pr-10"
              >
                {documents.map((doc: any) => (
                  <option key={doc.id} value={doc.id} className="bg-card">
                    {doc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-3.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Tools type buttons */}
          <div className="flex flex-col gap-1.5 border-t border-border/60 pt-4">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Select Tool</span>
            
            <button
              onClick={() => setActiveTool("summarize")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "summarize" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <FileText className="w-4 h-4" />
              Summary Generator
            </button>

            <button
              onClick={() => setActiveTool("flashcards")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "flashcards" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <BookMarked className="w-4 h-4" />
              Generate Flashcards
            </button>

            <button
              onClick={() => setActiveTool("quiz")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "quiz" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <Brain className="w-4 h-4" />
              Generate Quiz
            </button>

            <button
              onClick={() => setActiveTool("compare")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "compare" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <ArrowLeftRight className="w-4 h-4" />
              Compare Documents
            </button>

            <button
              onClick={() => setActiveTool("explain")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "explain" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <HelpCircle className="w-4 h-4" />
              Explain Paragraph
            </button>

            <button
              onClick={() => setActiveTool("translate")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "translate" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <Languages className="w-4 h-4" />
              Translate File
            </button>

            <button
              onClick={() => setActiveTool("faqs")}
              className={cn(
                "flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold hover:bg-secondary/30 transition-colors text-left",
                activeTool === "faqs" ? "text-primary bg-primary/5 border border-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              <BookOpen className="w-4 h-4" />
              Frequently Asked Q&A
            </button>
          </div>

          {/* Trigger button */}
          <button
            onClick={() => runToolMutation.mutate()}
            disabled={!selectedDocId || isProcessing}
            className="w-full bg-primary hover:bg-primary/95 text-white font-medium py-2 rounded-lg text-xs transition-all active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-primary/20"
          >
            {isProcessing ? "Analyzing..." : "Analyze Document"}
          </button>
        </div>

        {/* Dynamic Display area */}
        <div className="lg:col-span-3">
          <div className="glass-panel rounded-xl p-8 border border-white/5 min-h-[400px] flex flex-col justify-between">
            {/* 1. Loader block */}
            {isProcessing && (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                <span className="text-muted-foreground text-xs font-medium animate-pulse">Running advanced AI models...</span>
              </div>
            )}

            {/* 2. Empty state block */}
            {!isProcessing &&
              !summaryData &&
              flashcards.length === 0 &&
              quizQuestions.length === 0 &&
              !comparisonData &&
              !explanationData &&
              !translationData &&
              faqs.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-secondary/20 flex items-center justify-center border border-border">
                    <Sparkles className="w-6 h-6 text-muted-foreground/60" />
                  </div>
                  <div className="max-w-sm space-y-1">
                    <span className="font-bold text-white block text-sm">AI Tool Pending</span>
                    <span className="text-xs text-muted-foreground block">
                      Select a document, choose your analytics tool, and click "Analyze Document" to generate results.
                    </span>
                  </div>
                </div>
              )}

            {/* 3. Output Displays */}
            {!isProcessing && (
              <div className="space-y-6 flex-1 text-xs">
                
                {/* A. Summary Display */}
                {activeTool === "summarize" && summaryData && (
                  <div className="prose prose-invert max-w-none text-white/95 leading-relaxed">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{summaryData}</ReactMarkdown>
                  </div>
                )}

                {/* B. Flashcards Display (Flipping cards grid) */}
                {activeTool === "flashcards" && flashcards.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {flashcards.map((card, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleCardFlip(idx)}
                        className="h-36 cursor-pointer group [perspective:1000px]"
                      >
                        <div
                          className={cn(
                            "relative w-full h-full text-center transition-all duration-500 [transform-style:preserve-3d] rounded-xl border border-border p-5 flex items-center justify-center",
                            flippedCards[idx] ? "[transform:rotateY(180deg)] bg-primary/10 border-primary/30" : "bg-secondary/5 hover:bg-secondary/15"
                          )}
                        >
                          {/* Front Side */}
                          <div className="absolute inset-0 p-5 flex flex-col justify-between [backface-visibility:hidden]">
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest block text-left">Card {idx + 1}</span>
                            <span className="font-bold text-white text-xs block leading-snug">{card.question}</span>
                            <span className="text-[10px] text-primary block text-right font-medium">Click to flip</span>
                          </div>
                          {/* Back Side */}
                          <div className="absolute inset-0 p-5 flex flex-col justify-between [transform:rotateY(180deg)] [backface-visibility:hidden]">
                            <span className="text-[9px] font-bold text-primary uppercase tracking-widest block text-left">Answer</span>
                            <span className="text-muted-foreground text-xs block leading-relaxed">{card.answer}</span>
                            <span className="text-[10px] text-muted-foreground/60 block text-right font-medium">Click to flip</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* C. Quiz Display */}
                {activeTool === "quiz" && quizQuestions.length > 0 && (
                  <div className="space-y-6">
                    {quizQuestions.map((q, qIdx) => (
                      <div key={qIdx} className="space-y-3 p-4 rounded-xl border border-border bg-secondary/5">
                        <span className="text-white font-bold block text-xs">
                          {qIdx + 1}. {q.question}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt: string) => {
                            const isSelected = selectedQuizAnswers[qIdx] === opt
                            const isCorrect = q.answer === opt
                            
                            return (
                              <button
                                key={opt}
                                onClick={() => handleOptionSelect(qIdx, opt)}
                                className={cn(
                                  "w-full text-left p-3 rounded-lg border text-xs transition-all",
                                  isSelected 
                                    ? "bg-primary/20 border-primary text-white" 
                                    : "bg-secondary/10 border-border text-muted-foreground hover:text-white"
                                )}
                              >
                                {opt}
                              </button>
                            )
                          })}
                        </div>
                        {quizSubmitted && (
                          <div className="pt-2 text-[10px] flex items-center gap-1">
                            <span className="font-semibold text-muted-foreground">Correct Answer:</span>
                            <span className="text-emerald-400 font-bold">{q.answer}</span>
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="pt-4 flex justify-between items-center border-t border-border/60">
                      {quizSubmitted ? (
                        <div className="text-xs text-white">
                          Quiz Completed! Score:{" "}
                          <span className="text-primary font-bold">{getQuizScore()}</span> / {quizQuestions.length}
                        </div>
                      ) : (
                        <button
                          onClick={() => setQuizSubmitted(true)}
                          disabled={Object.keys(selectedQuizAnswers).length !== quizQuestions.length}
                          className="bg-primary hover:bg-primary/95 text-white font-semibold py-2 px-6 rounded-lg text-xs disabled:opacity-50 transition-colors"
                        >
                          Submit Answers
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* D. Comparison Form & View */}
                {activeTool === "compare" && (
                  <div className="space-y-6">
                    {!comparisonData && (
                      <div className="space-y-3 max-w-sm">
                        <label className="text-xs text-muted-foreground font-semibold block">Select Target Document to Compare</label>
                        <div className="relative">
                          <select
                            value={targetCompareDocId}
                            onChange={(e) => setTargetCompareDocId(e.target.value)}
                            className="w-full appearance-none bg-secondary/35 border border-border text-white px-4 py-2.5 rounded-lg outline-none cursor-pointer text-xs pr-10"
                          >
                            <option value="">Select File...</option>
                            {documents
                              .filter((d: any) => d.id !== selectedDocId)
                              .map((doc: any) => (
                                <option key={doc.id} value={doc.id} className="bg-card">
                                  {doc.name}
                                </option>
                              ))}
                          </select>
                          <ChevronDown className="absolute right-3 top-3.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                        </div>
                      </div>
                    )}
                    {comparisonData && (
                      <div className="prose prose-invert max-w-none text-white/95 leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{comparisonData}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                )}

                {/* E. Explainer Form & View */}
                {activeTool === "explain" && (
                  <div className="space-y-6">
                    {!explanationData && (
                      <div className="space-y-3">
                        <label className="text-xs text-muted-foreground font-semibold block">Paste Paragraph to Explain</label>
                        <textarea
                          placeholder="Paste a complex paragraph or technical text snippet here..."
                          value={explainParagraphText}
                          onChange={(e) => setExplainParagraphText(e.target.value)}
                          rows={6}
                          className="w-full bg-secondary/20 border border-border rounded-lg p-3 text-white outline-none focus:border-primary text-xs resize-none"
                        />
                      </div>
                    )}
                    {explanationData && (
                      <div className="space-y-4">
                        <div className="p-3 bg-secondary/15 rounded-lg border border-border italic text-muted-foreground leading-relaxed">
                          "{explainParagraphText}"
                        </div>
                        <div className="prose prose-invert max-w-none text-white/95 leading-relaxed">
                          <ReactMarkdown>{explanationData}</ReactMarkdown>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* F. Translation Form & View */}
                {activeTool === "translate" && (
                  <div className="space-y-6">
                    {!translationData && (
                      <div className="space-y-3 max-w-sm">
                        <label className="text-xs text-muted-foreground font-semibold block">Select Target Language</label>
                        <input
                          type="text"
                          placeholder="e.g. Spanish, German, Japanese"
                          value={targetLanguage}
                          onChange={(e) => setTargetLanguage(e.target.value)}
                          className="w-full bg-secondary/20 border border-border rounded-lg p-2.5 text-white outline-none focus:border-primary text-xs"
                        />
                      </div>
                    )}
                    {translationData && (
                      <div className="prose prose-invert max-w-none text-white/95 leading-relaxed">
                        <ReactMarkdown>{translationData}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                )}

                {/* G. FAQs Display */}
                {activeTool === "faqs" && faqs.length > 0 && (
                  <div className="space-y-4">
                    {faqs.map((faq, idx) => (
                      <div key={idx} className="space-y-1.5 p-4 rounded-xl border border-border bg-secondary/5">
                        <span className="text-white font-bold block text-xs">
                          Q: {faq.question}
                        </span>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          A: {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
