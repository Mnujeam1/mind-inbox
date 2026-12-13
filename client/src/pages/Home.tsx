import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mic, Send, Loader2 } from "lucide-react";
import { getLoginUrl } from "@/const";
import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";

export default function Home() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [input, setInput] = useState("");
  const [isAskMode, setIsAskMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [askResult, setAskResult] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  // tRPC hooks
  const createThoughtMutation = trpc.thoughts.create.useMutation();
  const listThoughtsQuery = trpc.thoughts.list.useQuery(undefined, {
    enabled: isAuthenticated && !isAskMode,
  });
  const askQuery = trpc.thoughts.ask.useQuery(
    { question: input },
    { enabled: false }
  );

  // Initialize Web Speech API
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.onstart = () => setIsListening(true);
        recognitionRef.current.onend = () => setIsListening(false);
        recognitionRef.current.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0].transcript)
            .join("");
          setInput((prev) => (prev ? prev + " " + transcript : transcript));
        };
      }
    }
  }, []);

  // Auto-focus input on mount
  useEffect(() => {
    if (inputRef.current && isAuthenticated) {
      inputRef.current.focus();
    }
  }, [isAuthenticated]);

  const handleSendThought = async () => {
    if (!input.trim()) return;

    try {
      await createThoughtMutation.mutateAsync({ content: input });
      setInput("");
      if (inputRef.current) {
        inputRef.current.focus();
      }
      // Invalidate and refetch thoughts list
      await listThoughtsQuery.refetch();
    } catch (error) {
      console.error("Failed to create thought:", error);
    }
  };

  const handleVoiceInput = () => {
    if (recognitionRef.current) {
      if (isListening) {
        recognitionRef.current.stop();
      } else {
        recognitionRef.current.start();
      }
    }
  };

  const handleAsk = async () => {
    if (!input.trim()) return;

    try {
      const result = await askQuery.refetch();
      if (result.data) {
        const answer = result.data.answer;
        const answerText = typeof answer === "string" ? answer : JSON.stringify(answer);
        setAskResult(answerText);
        setInput("");
      }
    } catch (error) {
      console.error("Failed to ask:", error);
    }
  };

  const toggleAskMode = () => {
    setIsAskMode(!isAskMode);
    setInput("");
    setAskResult(null);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 0);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
        <div className="text-center max-w-md">
          <h1 className="text-3xl font-light text-foreground mb-4">
            Mind Inbox
          </h1>
          <p className="text-foreground/70 mb-8 text-sm leading-relaxed">
            Capture your thoughts instantly. No organization needed. AI works
            silently in the background.
          </p>
          <Button
            onClick={() => (window.location.href = getLoginUrl())}
            className="w-full"
          >
            Sign In
          </Button>
          <a href="/local/index.html" className="mt-4 inline-block text-sm underline underline-offset-4">
            Try Local Recall without an account
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Main content area */}
      <div className="flex-1 flex flex-col items-center justify-start pt-8 px-4 pb-8">
        {/* Header */}
        <div className="w-full max-w-2xl mb-12">
          <h1 className="text-2xl font-light text-foreground mb-1">
            Mind Inbox
          </h1>
          <p className="text-xs text-foreground/50">
            {user?.name || "Welcome"}
          </p>
        </div>

        {/* Input section */}
        <div className="w-full max-w-2xl">
          {/* Textarea */}
          <div className="mb-4">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isAskMode
                  ? "Ask about anything you've written…"
                  : "Write anything… a thought, a task, a feeling"
              }
              className="w-full min-h-32 p-4 text-base resize-none border border-border rounded-lg bg-background text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-1 focus:ring-foreground/20"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) {
                  if (isAskMode) {
                    handleAsk();
                  } else {
                    handleSendThought();
                  }
                }
              }}
            />
          </div>

          {/* Voice and Send buttons */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex gap-3">
              {!isAskMode && (
                <button
                  onClick={handleVoiceInput}
                  disabled={isListening || createThoughtMutation.isPending}
                  className="w-12 h-12 rounded-full bg-foreground/10 hover:bg-foreground/15 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                  title="Voice input"
                >
                  <Mic
                    className={`w-5 h-5 text-foreground ${
                      isListening ? "animate-pulse" : ""
                    }`}
                  />
                </button>
              )}
            </div>

            <div className="flex gap-3">
              {input.trim() && !isAskMode && (
                <Button
                  onClick={handleSendThought}
                  disabled={createThoughtMutation.isPending}
                  className="px-6 py-2 h-auto text-sm"
                >
                  {createThoughtMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Send
                    </>
                  )}
                </Button>
              )}

              {input.trim() && isAskMode && (
                <Button
                  onClick={handleAsk}
                  disabled={askQuery.isLoading}
                  className="px-6 py-2 h-auto text-sm"
                >
                  {askQuery.isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Ask"
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Ask Mode Toggle */}
          <div className="mb-12">
            <button
              onClick={toggleAskMode}
              className="text-sm text-foreground/60 hover:text-foreground/80 transition-colors underline"
            >
              {isAskMode ? "← Back to capture" : "Ask your thoughts"}
            </button>
          </div>

          {/* Ask Result */}
          {isAskMode && askResult && (
            <div className="mb-12 p-4 bg-foreground/5 rounded-lg border border-border">
              <Streamdown>{askResult}</Streamdown>
            </div>
          )}

          {/* Timeline/History */}
          {!isAskMode && (
            <div className="space-y-4">
              {listThoughtsQuery.isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-foreground/40" />
                </div>
              ) : listThoughtsQuery.data && listThoughtsQuery.data.length > 0 ? (
                listThoughtsQuery.data.map((thought) => (
                  <div
                    key={thought.id}
                    className="pb-4 border-b border-border/30 last:border-b-0"
                  >
                    <p className="text-sm text-foreground/80 leading-relaxed line-clamp-3 mb-2">
                      {thought.content}
                    </p>
                    <p className="text-xs text-foreground/40">
                      {new Date(thought.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-center text-foreground/40 text-sm py-8">
                  No thoughts yet. Start capturing.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
