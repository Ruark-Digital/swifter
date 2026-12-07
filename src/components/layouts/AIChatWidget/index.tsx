import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
  useMemo,
  useReducer,
} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Send,
  X,
  Minimize2,
  Expand,
  Shrink,
  RotateCcw,
  Paperclip,
  File,
  Image,
  FileText,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAIChat, Message } from "@/hooks/useAIChat";
import { useUserRole } from "@/hooks/useUserRole";
import { useUser } from "@/store/authSlice";
import { getNavigationForRole } from "@/lib/navigation";
import MessageContainer from "./components/MessageContainer";
import {
  initialSurfaceStore,
  selectSurfacesByMessage,
  surfaceStoreReducer,
  type A2uiEventPayload,
} from "./a2ui/surfaceStore";
import type { A2uiClientAction } from "./a2ui/buildClientAction";
import { isWriteConfirmAction } from "@/lib/chatUserAction";

interface FileAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  file: File;
}

// Outbound attachment payload sent to the chat backend. The bytes travel
// inline as base64 in the JSON request body (see App.tsx `postChat`).
export interface ChatAttachment {
  name: string;
  type: string;
  contentBase64: string;
  size: number;
}

interface AIChatWidgetProps {
  onSendMessage?: (
    message: string,
    attachments?: ChatAttachment[]
  ) => Promise<string>;
  onStreamMessage?: (
    message: string,
    attachments: ChatAttachment[] | undefined,
    onDelta: (partial: string) => void,
    onTool?: (phase: "start" | "end", tool: string) => void,
    onSurface?: (payload: A2uiEventPayload) => void
  ) => Promise<void>;
  // Confirm-card click (confirm_write / cancel_write), streamed like a reply.
  onUserAction?: (
    action: A2uiClientAction,
    onDelta: (partial: string) => void,
    onSurface: (payload: A2uiEventPayload) => void
  ) => Promise<void>;
  onReset?: () => Promise<void>;
  apiEndpoint?: string;
  className?: string;
  maxFileSize?: number;
  allowedFileTypes?: string[];
  theme?: "light" | "dark" | "auto";
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  showTypingIndicator?: boolean;
  enableSoundNotifications?: boolean;
  placeholder?: string;
  welcomeMessage?: string;
}

// Suggested prompts are scoped to the pages a role can actually reach. Each
// entry is keyed by the exact nav route it belongs to; a prompt is only shown
// when that route is present in the user's navigation (see getNavigationForRole,
// which already applies role + module gating). Insertion order is the display
// priority — the list is capped so the widget stays tidy for wide roles.
const PROMPTS_BY_ROUTE: Record<string, string> = {
  "/dashboard/contract-management": "Summarize my active contracts",
  "/dashboard/solicitation": "Show my open solicitations",
  "/dashboard/evaluation": "What's awaiting my evaluation?",
  "/dashboard/project-management": "Give me a status update on my projects",
  "/dashboard/vendor": "How many active vendors do we have?",
  "/dashboard/user-management": "What's our current team role distribution?",
  "/dashboard/companies": "How many companies are on the platform?",
  "/dashboard/subscription": "Show subscription distribution across plans",
};

const MAX_SUGGESTED_PROMPTS = 4;

const ACTION_ERROR_MESSAGE =
  "Sorry, I couldn't complete that action. Please try again.";

const createWelcomeMessage = (content: string): Message => ({
  id: "welcome-message",
  content,
  sender: "ai",
  timestamp: new Date(),
});

// Read a File into base64 (without the `data:...;base64,` prefix) for the
// chat backend's inline `attachments` payload.
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const AIChatWidget: React.FC<AIChatWidgetProps> = ({
  onSendMessage,
  onStreamMessage,
  onUserAction,
  onReset,
  apiEndpoint,
  className,
  maxFileSize = 10 * 1024 * 1024, // 10MB default
  allowedFileTypes = ["image/*", "text/*", ".pdf", ".doc", ".docx", ".txt"],
  // theme = "auto",
  position = "bottom-right",
  showTypingIndicator = true,
  // enableSoundNotifications = false,
  placeholder = "Type your message...",
  welcomeMessage = "Hello! How can I help you today?",
}) => {
  const { userRole } = useUserRole();
  const user = useUser();
  const suggestedPrompts = useMemo(() => {
    // Reuse the sidebar's navigation as the single source of truth for what the
    // user can reach (role + module gated), then surface only the prompts whose
    // route is actually in that navigation.
    const navigation = getNavigationForRole(userRole, "/", user?.module);
    const reachableRoutes = new Set<string>();
    navigation.forEach((item) => {
      reachableRoutes.add(item.to);
      item.children?.forEach((child) => reachableRoutes.add(child.to));
    });

    return Object.entries(PROMPTS_BY_ROUTE)
      .filter(([route]) => reachableRoutes.has(route))
      .map(([, prompt]) => prompt)
      .slice(0, MAX_SUGGESTED_PROMPTS);
  }, [userRole, user?.module]);

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<FileAttachment[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [activeTools, setActiveTools] = useState<string[]>([]);
  // const [uploadProgress, setUploadProgress] = useState<Record<string, number>>(
  //   {}
  // );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Use the AI chat hook for state management
  const {
    messages: hookMessages,
    isLoading: hookIsLoading,
    sendMessage: hookSendMessage,
    clearMessages: hookClearMessages,
  } = useAIChat({
    apiEndpoint,
    onError: (error) => {
      console.error("AI Chat Widget Error:", error);
    },
  });

  // Custom state management when using external onSendMessage/onStreamMessage.
  // Seed from the caller-provided welcomeMessage so the greeting is correct on
  // first paint (e.g. role-scoped text) instead of flashing a hardcoded default.
  const [customMessages, setCustomMessages] = useState<Message[]>(() => [
    createWelcomeMessage(welcomeMessage),
  ]);
  const [customIsLoading, setCustomIsLoading] = useState(false);
  // A2UI surfaces live beside the messages, keyed by surfaceId, each tagged
  // with the assistant message that created it.
  const [surfaceStore, dispatchSurfaces] = useReducer(
    surfaceStoreReducer,
    initialSurfaceStore
  );
  const surfacesByMessage = useMemo(
    () => selectSurfacesByMessage(surfaceStore),
    [surfaceStore]
  );

  useEffect(() => {
    setCustomMessages((prev) => {
      const hasOnlyAiMessage =
        prev.length === 1 && prev[0]?.sender === "ai";

      return hasOnlyAiMessage ? [createWelcomeMessage(welcomeMessage)] : prev;
    });
  }, [welcomeMessage]);

  // Use custom state when streaming or custom handler is provided, otherwise use hook state
  const useCustom = Boolean(onSendMessage || onStreamMessage);
  const messages = useCustom ? customMessages : hookMessages;
  const isLoading = useCustom ? customIsLoading : hookIsLoading;
  const sendMessage = useCustom ? undefined : hookSendMessage;
  const clearMessages = useCustom
    ? async () => {
        try {
          if (onReset) await onReset();
          setCustomMessages([createWelcomeMessage(welcomeMessage)]);
          setActiveTools([]);
          dispatchSurfaces({ type: "reset" });
        } catch (error) {
          console.error("AI Chat reset failed:", error);
        }
      }
    : hookClearMessages;

  const hasUserMessage = messages.some((m) => m.sender === "user");

  // Position classes mapping
  const positionClasses = useMemo(() => {
    const positions = {
      "bottom-right": "bottom-4 right-4",
      "bottom-left": "bottom-4 left-4",
      "top-right": "top-4 right-4",
      "top-left": "top-4 left-4",
    };
    return positions[position];
  }, [position]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      // Use a small delay to ensure DOM is updated
      const timeoutId = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
          inline: "nearest",
        });
      }, 100);

      return () => clearTimeout(timeoutId);
    }
  }, [messages, isLoading]);

  // Auto-scroll when loading state changes
  useEffect(() => {
    if (isLoading && messagesEndRef.current) {
      const timeoutId = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
          inline: "nearest",
        });
      }, 150);

      return () => clearTimeout(timeoutId);
    }
  }, [isLoading]);

  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isMinimized]);

  // Typing indicator simulation.
  // Tradeoff: this effect intentionally mirrors `isLoading`/`showTypingIndicator`
  // into `isTyping` state, which trips react-doctor/no-adjust-state-on-prop-change.
  // The semantics ("show while loading, auto-hide after 3s even if still loading,
  // hide when loading stops") need a timer-driven transition that can't be purely
  // derived during render — every alternative we tried (Pattern A discriminator,
  // ref+forceRender, child key-reset) ends up calling setState in another effect
  // and tripping the same rule. Documented FP; revisit if the rule learns the
  // timer-handoff pattern.
  useEffect(() => {
    if (isLoading && showTypingIndicator) {
      setIsTyping(true);
      const timer = setTimeout(() => setIsTyping(false), 3000);
      return () => clearTimeout(timer);
    } else {
      setIsTyping(false);
    }
  }, [isLoading, showTypingIndicator]);

  const handleFileSelect = useCallback(
    (files: FileList | null) => {
      if (!files) return;

      const newFiles: FileAttachment[] = [];
      const errors: string[] = [];

      Array.from(files).forEach((file) => {
        if (file.size > maxFileSize) {
          errors.push(
            `${file.name} is too large (max ${Math.round(
              maxFileSize / 1024 / 1024
            )}MB)`
          );
          return;
        }

        // Check file type
        const isAllowedType = allowedFileTypes.some((type) => {
          if (type.includes("*")) {
            return file.type.startsWith(type.replace("*", ""));
          }
          return file.name.toLowerCase().endsWith(type.toLowerCase());
        });

        if (!isAllowedType) {
          errors.push(`${file.name} is not a supported file type`);
          return;
        }

        const fileAttachment: FileAttachment = {
          id: crypto.randomUUID(),
          name: file.name,
          size: file.size,
          type: file.type,
          file,
          url: URL.createObjectURL(file),
        };
        newFiles.push(fileAttachment);
      });

      if (errors.length > 0) {
        console.warn("File upload errors:", errors.join(", "));
        // You could show a toast notification here
      }

      setAttachedFiles((prev) => [...prev, ...newFiles]);
    },
    [maxFileSize, allowedFileTypes]
  );

  const handleFileRemove = useCallback((fileId: string) => {
    setAttachedFiles((prev) => {
      const updated = prev.filter((f) => f.id !== fileId);
      const removedFile = prev.find((f) => f.id === fileId);
      if (removedFile?.url) {
        URL.revokeObjectURL(removedFile.url);
      }
      return updated;
    });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      handleFileSelect(e.dataTransfer.files);
    },
    [handleFileSelect]
  );

  // includeAttachments: false sends only the text and leaves the composer's
  // files waiting (a surface action must not upload them).
  const handleSendMessage = async (
    overrideText?: string,
    { includeAttachments = true }: { includeAttachments?: boolean } = {}
  ) => {
    const baseText = overrideText ?? inputValue;
    const filesToSend = includeAttachments ? [...attachedFiles] : [];
    if ((!baseText.trim() && filesToSend.length === 0) || isLoading) return;

    const messageContent = baseText.trim();
    if (overrideText === undefined) setInputValue("");
    if (includeAttachments) setAttachedFiles([]);

    // Lightweight metadata shown on the user's message bubble; the raw bytes
    // are encoded lazily below, only for the outbound request.
    const attachmentMeta = filesToSend.map((f) => ({
      name: f.name,
      type: f.type,
      size: f.size,
    }));
    const encodeAttachments = async (): Promise<ChatAttachment[] | undefined> =>
      filesToSend.length
        ? Promise.all(
            filesToSend.map(async (f) => ({
              name: f.name,
              type: f.type,
              size: f.size,
              contentBase64: await fileToBase64(f.file),
            }))
          )
        : undefined;

    try {
      if (onStreamMessage) {
        // Add user message to custom state
        const userMessage = {
          id: crypto.randomUUID(),
          content: messageContent,
          sender: "user" as const,
          timestamp: new Date(),
          attachments: attachmentMeta.length ? attachmentMeta : undefined,
        };

        setCustomMessages((prev) => [...prev, userMessage]);
        setCustomIsLoading(true);

        // Create placeholder AI message and stream deltas into it
        const aiMessageId = crypto.randomUUID();
        setCustomMessages((prev) => [
          ...prev,
          {
            id: aiMessageId,
            content: "",
            sender: "ai" as const,
            timestamp: new Date(),
          },
        ]);

        try {
          const attachments = await encodeAttachments();
          await onStreamMessage(
            messageContent,
            attachments,
            (partial) => {
              setCustomMessages((prev) =>
                prev.map((m) =>
                  m.id === aiMessageId ? { ...m, content: m.content + partial } : m
                )
              );
            },
            (phase, tool) => {
              setActiveTools((prev) =>
                phase === "start"
                  ? [...prev, tool]
                  : prev.filter((t) => t !== tool)
              );
            },
            (payload) => {
              dispatchSurfaces({
                type: "apply",
                messageId: aiMessageId,
                messages: payload.messages,
              });
            }
          );
        } catch (error) {
          console.error("Streaming error:", error);
          // Replace the empty placeholder with a clear error message
          setCustomMessages((prev) =>
            prev.map((m) =>
              m.id === aiMessageId
                ? {
                    ...m,
                    content:
                      "Sorry, I couldn't process your request right now. Please try again.",
                  }
                : m
            )
          );
          // Stop further error propagation to avoid duplicate error messages
          return;
        } finally {
          setCustomIsLoading(false);
          setActiveTools([]);
        }
      } else if (onSendMessage) {
        // Add user message to custom state
        const userMessage = {
          id: crypto.randomUUID(),
          content: messageContent,
          sender: "user" as const,
          timestamp: new Date(),
          attachments: attachmentMeta.length ? attachmentMeta : undefined,
        };

        setCustomMessages((prev) => [...prev, userMessage]);
        setCustomIsLoading(true);

        try {
          // Get AI response using custom handler
          const attachments = await encodeAttachments();
          const aiResponse = await onSendMessage(messageContent, attachments);

          // Add AI response to custom state
          if (aiResponse) {
            const aiMessage = {
              id: crypto.randomUUID(),
              content: aiResponse,
              sender: "ai" as const,
              timestamp: new Date(),
            };

            setCustomMessages((prev) => [...prev, aiMessage]);
          }
        } finally {
          setCustomIsLoading(false);
        }
      } else {
        // Use hook's sendMessage for default behavior
        if (sendMessage) {
          await sendMessage(messageContent);
        }
      }
    } catch (error) {
      console.error("Failed to send message:", error);

      if (useCustom) {
        // Add error message to custom state
        const errorMessage = {
          id: crypto.randomUUID(),
          content:
            "Sorry, I encountered an error while processing your message. Please try again.",
          sender: "ai" as const,
          timestamp: new Date(),
        };

        setCustomMessages((prev) => [...prev, errorMessage]);
        setCustomIsLoading(false);
      }
    }
  };

  // A surface button click. Write confirms go to the server as a userAction and
  // the fixed reply streams into a new assistant message; the status update
  // targets the card's surfaceId, so the card in its earlier message updates.
  // A rejection re-enables the clicked card.
  const handleSurfaceAction = async (action: A2uiClientAction): Promise<void> => {
    if (!isWriteConfirmAction(action.name)) {
      // Per D-10: any other action is a normal user chat turn.
      const text = action.userMessage?.trim();
      if (!text) {
        console.warn("[a2ui] action has no userMessage", action.name);
        return;
      }
      if (isLoading) throw new Error("A reply is still streaming");
      await handleSendMessage(text, { includeAttachments: false });
      return;
    }
    if (!onUserAction) throw new Error("User actions are not supported");
    if (isLoading) throw new Error("A reply is still streaming");

    const replyId = crypto.randomUUID();
    setCustomMessages((prev) => [
      ...prev,
      { id: replyId, content: "", sender: "ai" as const, timestamp: new Date() },
    ]);
    setCustomIsLoading(true);
    try {
      await onUserAction(
        action,
        (partial) => {
          setCustomMessages((prev) =>
            prev.map((m) =>
              m.id === replyId ? { ...m, content: m.content + partial } : m
            )
          );
        },
        (payload) => {
          dispatchSurfaces({
            type: "apply",
            messageId: replyId,
            messages: payload.messages,
          });
        }
      );
    } catch (error) {
      console.error("Surface action error:", error);
      setCustomMessages((prev) =>
        prev.map((m) =>
          m.id === replyId ? { ...m, content: ACTION_ERROR_MESSAGE } : m
        )
      );
      throw error;
    } finally {
      setCustomIsLoading(false);
    }
  };

  // Stable callback for MessageContainer (memoized) that runs the latest handler.
  const surfaceActionRef = useRef(handleSurfaceAction);
  useLayoutEffect(() => {
    surfaceActionRef.current = handleSurfaceAction;
  });
  const onSurfaceAction = useCallback(
    (action: A2uiClientAction) => surfaceActionRef.current(action),
    []
  );

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    const textarea = inputRef.current as HTMLTextAreaElement;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
    }
  }, [inputValue]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = useCallback((fileType: string) => {
    if (fileType.startsWith("image/"))
      return <Image className="h-4 w-4 text-blue-500" />;
    if (fileType.includes("text") || fileType.includes("document"))
      return <FileText className="h-4 w-4 text-green-500" />;
    if (fileType.includes("pdf"))
      return <File className="h-4 w-4 text-red-500" />;
    return <File className="h-4 w-4 text-gray-500" />;
  }, []);

  const getFileTypeColor = useCallback((fileType: string) => {
    if (fileType.startsWith("image/")) return "bg-blue-50 border-blue-200";
    if (fileType.includes("text") || fileType.includes("document"))
      return "bg-green-50 border-green-200";
    if (fileType.includes("pdf")) return "bg-red-50 border-red-200";
    return "bg-gray-50 border-gray-200";
  }, []);

  const toggleChat = useCallback(() => {
    setIsOpen(!isOpen);
    setIsMinimized(false);
  }, [isOpen]);

  const minimizeChat = useCallback(() => {
    setIsMinimized(!isMinimized);
  }, [isMinimized]);

  const closeChat = useCallback(() => {
    setIsOpen(false);
    setIsMinimized(false);
  }, []);

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  // Enhanced message rendering with MessageContainer
  const renderMessage = useCallback((message: Message) => {
    return (
      <MessageContainer
        key={message.id}
        id={message.id}
        content={message.content}
        sender={message.sender}
        timestamp={message.timestamp}
        referencedMessage={message.referencedMessage}
        attachments={message.attachments}
        surfaces={surfacesByMessage[message.id]}
        onSurfaceAction={onSurfaceAction}
      />
    );
  }, [surfacesByMessage, onSurfaceAction]);

  return (
    <TooltipProvider>
      <div
        className={cn(
          "fixed z-50 transition-all duration-300",
          positionClasses,
          className
        )}
      >
        {/* Chat Toggle Button */}
        {!isOpen && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={toggleChat}
                className="group relative flex items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-[#07004D]/25"
                aria-label="Open SwiftPro Assistant"
              >
                <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#07004D] font-quicksand text-2xl font-bold text-white shadow-lg shadow-[#07004D]/30 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-xl group-hover:shadow-[#07004D]/40">
                  S
                  <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-60"></span>
                    <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-violet-500 ring-2 ring-white dark:ring-slate-900"></span>
                  </span>
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="left"
              className="border-[#07004D] bg-[#07004D] text-white"
            >
              <p>Ask the SwiftPro Assistant</p>
            </TooltipContent>
          </Tooltip>
        )}

        {/* Chat Window */}
        {isOpen && (
          <Card
            ref={chatContainerRef}
            className={cn(
              "flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-300 ease-in-out dark:border-slate-800 dark:bg-slate-950",
              isMinimized ? "h-14" : "h-[min(720px,calc(100vh-6rem))]",
              isDragOver &&
                "ring-2 ring-blue-500 ring-opacity-50 bg-blue-50/50",
              isExpanded
                ? "w-[calc(100vw-2rem)] md:w-[min(64vw,960px)]"
                : "w-[calc(100vw-2rem)] sm:w-[480px]"
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Chat Header */}
            <CardHeader className="shrink-0 bg-[#07004D] px-4 py-3 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 font-quicksand text-lg font-bold ring-1 ring-white/15">
                    S
                  </div>
                  <div>
                    <CardTitle className="font-quicksand text-base font-semibold tracking-tight">
                      SwiftPro Assistant
                    </CardTitle>
                    {activeTools.length > 0 ? (
                      <p className="flex items-center gap-1.5 text-xs text-violet-200">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400"></span>
                        Consulting {activeTools.join(", ")}…
                      </p>
                    ) : isTyping ? (
                      <p className="flex items-center gap-1.5 text-xs text-violet-200">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400"></span>
                        Typing…
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-white/60">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                        Online
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleExpand}
                        className="h-8 w-8 text-white hover:bg-white/20 transition-colors"
                      >
                        {isExpanded ? (
                          <Shrink className="h-4 w-4" />
                        ) : (
                          <Expand className="h-4 w-4" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{isExpanded ? "Collapse width" : "Expand to 50%"}</p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={clearMessages}
                        className="h-8 w-8 text-white hover:bg-white/20 transition-colors"
                        disabled={messages.length === 0}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Clear conversation</p>
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={minimizeChat}
                        className="h-8 w-8 text-white hover:bg-white/20 transition-colors"
                      >
                        <Minimize2 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Minimize</p>
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={closeChat}
                        className="h-8 w-8 text-white hover:bg-white/20 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Close chat</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </CardHeader>

            {/* Chat Content */}
            {!isMinimized && (
              <CardContent className="flex min-h-0 flex-1 flex-col p-0">
                {/* Welcome Message */}
                {messages.length === 0 && (
                  <div className="flex-1 flex items-center justify-center p-6">
                    <div className="text-center space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                        <Bot className="h-8 w-8 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                          Welcome to AI Assistant
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 max-w-xs">
                          {welcomeMessage}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Messages Area */}
                {messages.length > 0 && (
                  <ScrollArea
                    // Radix wraps content in a `display: table` div that grows with
                    // its content; force block so messages wrap to the panel width.
                    className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block"
                  >
                    {/* One centred reading column: wide enough for surfaces, capped when expanded. */}
                    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-5">
                      {messages
                        .filter(
                          (message) =>
                            !isLoading ||
                            message.content.trim() !== '' ||
                            (message.attachments?.length ?? 0) > 0 ||
                            (surfacesByMessage[message.id]?.length ?? 0) > 0
                        )
                        .map(renderMessage)}
                      {isLoading && (
                        <div className="animate-in slide-in-from-bottom-2 duration-300">
                          <div className="mb-1.5 flex items-center gap-2">
                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg bg-[#07004D] font-quicksand text-xs font-bold text-white dark:bg-violet-500">
                              S
                            </div>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                              SwiftPro Assistant
                            </span>
                          </div>
                          <div className="py-1">
                            <div className="flex items-center gap-1.5">
                              <span className="h-2 w-2 animate-bounce rounded-full bg-[#07004D]/50 [animation-delay:-0.3s] dark:bg-violet-400"></span>
                              <span className="h-2 w-2 animate-bounce rounded-full bg-[#07004D]/50 [animation-delay:-0.15s] dark:bg-violet-400"></span>
                              <span className="h-2 w-2 animate-bounce rounded-full bg-[#07004D]/50 dark:bg-violet-400"></span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={messagesEndRef} className="h-1" />
                    </div>
                  </ScrollArea>
                )}

                {/* Loading overlay when no messages exist */}
                {isLoading && messages.length === 0 && (
                  <div className="flex-1 flex items-center justify-center p-6">
                    <div className="text-center space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center animate-pulse">
                        <Bot className="h-8 w-8 text-white" />
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-2 mb-2">
                          <div className="flex space-x-1">
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">
                          Processing your message...
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* File Attachments */}
                {attachedFiles.length > 0 && (
                  <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 mb-2">
                        <Paperclip className="h-4 w-4 text-gray-500" />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Attachments ({attachedFiles.length})
                        </span>
                      </div>
                      {attachedFiles.map((file) => (
                        <div
                          key={file.id}
                          className={cn(
                            "flex items-center gap-3 p-3 rounded-lg border transition-all duration-200 hover:shadow-sm",
                            getFileTypeColor(file.type)
                          )}
                        >
                          {getFileIcon(file.type)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate text-gray-900 dark:text-gray-100">
                              {file.name}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-xs text-gray-500">
                                {formatFileSize(file.size)}
                              </p>
                              <Badge
                                variant="secondary"
                                className="text-xs px-2 py-0"
                              >
                                {file.type.split("/")[0] || "file"}
                              </Badge>
                            </div>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleFileRemove(file.id)}
                                className="h-8 w-8 text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Remove file</p>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested prompts (before the first question) */}
                {!hasUserMessage &&
                  !isLoading &&
                  attachedFiles.length === 0 &&
                  suggestedPrompts.length > 0 && (
                  <div className="px-4 pb-1 pt-3">
                    <p className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Try asking
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {suggestedPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handleSendMessage(prompt)}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#07004D] transition-colors hover:border-[#07004D]/30 hover:bg-[#07004D]/5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Input Area */}
                <div className="shrink-0 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                  {isDragOver && (
                    <div className="mb-3 p-4 border-2 border-dashed border-blue-400 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Paperclip className="h-6 w-6 text-blue-500" />
                        <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                          Drop files here to attach
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Composer: one rounded field, text on top, actions underneath. */}
                  <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-300 bg-white shadow-sm transition-colors focus-within:border-[#07004D] focus-within:ring-2 focus-within:ring-[#07004D]/15 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:border-violet-400 dark:focus-within:ring-violet-400/20">
                    <textarea
                      ref={inputRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyPress}
                      placeholder={placeholder}
                      disabled={isLoading}
                      rows={1}
                      className="block w-full resize-none overflow-y-auto bg-transparent px-4 pb-1 pt-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100 dark:placeholder:text-slate-500"
                      style={{
                        height: "auto",
                        minHeight: "44px",
                        maxHeight: "160px",
                      }}
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = "auto";
                        target.style.height =
                          Math.min(target.scrollHeight, 160) + "px";
                      }}
                    />

                    <div className="flex items-center justify-between px-2 pb-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isLoading}
                            aria-label="Attach a file"
                            className="h-8 w-8 rounded-lg text-slate-500 transition-colors hover:bg-[#07004D]/5 hover:text-[#07004D] disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-violet-300"
                          >
                            <Paperclip className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Attach a file</p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={() => handleSendMessage()}
                            disabled={
                              (!inputValue.trim() &&
                                attachedFiles.length === 0) ||
                              isLoading
                            }
                            size="icon"
                            aria-label="Send message"
                            className="h-8 w-8 rounded-lg bg-[#07004D] transition-colors hover:bg-[#0a0668] disabled:bg-slate-200 dark:bg-violet-500 dark:hover:bg-violet-400 dark:disabled:bg-slate-800"
                          >
                            <Send className="h-4 w-4 text-white" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>
                            {isLoading ? "Sending..." : "Send message (Enter)"}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={allowedFileTypes.join(",")}
                    onChange={(e) => {
                      handleFileSelect(e.target.files);
                      // Reset so re-selecting the same file still fires onChange.
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </div>
              </CardContent>
            )}
          </Card>
        )}
      </div>
    </TooltipProvider>
  );
};

export default AIChatWidget;
