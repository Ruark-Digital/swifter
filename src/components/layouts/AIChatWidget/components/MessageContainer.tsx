import React, { memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import { cn } from "@/lib/utils";
import { Bot, User, CheckCircle2, Quote, Paperclip } from "lucide-react";
import "@/assets/highlight-github.css";
import { A2uiSurface } from "../a2ui/A2uiSurface";
import { SurfaceErrorBoundary } from "../a2ui/SurfaceErrorBoundary";
import type { SurfaceState } from "../a2ui/surfaceStore";
import type { A2uiClientAction } from "../a2ui/buildClientAction";

export interface ReferencedMessage {
  id: string;
  content: string;
  sender: "user" | "ai";
  timestamp: Date;
}

export interface MessageAttachment {
  name: string;
  type: string;
  size: number;
}

export interface MessageContainerProps {
  id: string;
  content: string;
  sender: "user" | "ai";
  timestamp: Date;
  referencedMessage?: ReferencedMessage;
  attachments?: MessageAttachment[];
  surfaces?: SurfaceState[];
  // Surface button clicks; without it surface buttons render disabled.
  onSurfaceAction?: (action: A2uiClientAction) => Promise<void>;
  className?: string;
}

const formatAttachmentSize = (bytes: number) => {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(1))} ${units[i]}`;
};

const formatTime = (date: Date) => {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const MessageContainer: React.FC<MessageContainerProps> = memo(({
  content,
  sender,
  timestamp,
  referencedMessage,
  attachments,
  surfaces,
  onSurfaceAction,
  className,
}) => {
  const isUser = sender === "user";

  // Memoize markdown components for performance
  const markdownComponents = useMemo(() => ({
    // Custom paragraph styling
    p: ({ children, ...props }: any) => (
      <p className="mt-0 mb-2 last:mb-0 leading-relaxed" {...props}>
        {children}
      </p>
    ),
    
    // Custom heading styles
    h1: ({ children, ...props }: any) => (
      <h1 className="text-xl font-bold mb-3 text-gray-900 dark:text-gray-100" {...props}>
        {children}
      </h1>
    ),
    h2: ({ children, ...props }: any) => (
      <h2 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100" {...props}>
        {children}
      </h2>
    ),
    h3: ({ children, ...props }: any) => (
      <h3 className="text-base font-semibold mb-2 text-gray-900 dark:text-gray-100" {...props}>
        {children}
      </h3>
    ),

    // Custom list styles
    ul: ({ children, ...props }: any) => (
      <ul className="list-disc list-inside mb-2 space-y-1 ml-4" {...props}>
        {children}
      </ul>
    ),
    ol: ({ children, ...props }: any) => (
      <ol className="list-decimal list-inside mb-2 space-y-1 ml-4" {...props}>
        {children}
      </ol>
    ),
    li: ({ children, ...props }: any) => (
      <li className="leading-relaxed" {...props}>
        {children}
      </li>
    ),

    // Custom code block styling
    code: ({ inline, className, children, ...props }: any) => {
      const match = /language-(\w+)/.exec(className || "");
      
      if (!inline && match) {
        return (
          <div className="relative mb-4">
            <div className="flex items-center justify-between bg-gray-100 dark:bg-gray-800 px-4 py-2 rounded-t-lg border-b border-gray-200 dark:border-gray-700">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase">
                {match[1]}
              </span>
            </div>
            <pre className="bg-gray-50 dark:bg-gray-900 p-4 rounded-b-lg overflow-x-auto border border-gray-200 dark:border-gray-700 border-t-0">
              <code className={className} {...props}>
                {children}
              </code>
            </pre>
          </div>
        );
      }
      
      return (
        <code
          className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono border border-gray-200 dark:border-gray-700"
          {...props}
        >
          {children}
        </code>
      );
    },

    // Custom blockquote styling
    blockquote: ({ children, ...props }: any) => (
      <blockquote
        className="shadow-[inset_3px_0_0_0_#07004D] pl-4 py-2 mb-4 bg-[#07004D]/5 dark:bg-violet-900/20 rounded-r-lg"
        {...props}
      >
        <div className="text-gray-700 dark:text-gray-300 italic">
          {children}
        </div>
      </blockquote>
    ),

    // Custom table styling
    table: ({ children, ...props }: any) => (
      <div className="overflow-x-auto mb-4">
        <table className="min-w-full border border-gray-200 dark:border-gray-700 rounded-lg" {...props}>
          {children}
        </table>
      </div>
    ),
    thead: ({ children, ...props }: any) => (
      <thead className="bg-gray-50 dark:bg-gray-800" {...props}>
        {children}
      </thead>
    ),
    th: ({ children, ...props }: any) => (
      <th className="px-4 py-2 text-left text-sm font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700" {...props}>
        {children}
      </th>
    ),
    td: ({ children, ...props }: any) => (
      <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700" {...props}>
        {children}
      </td>
    ),

    // Custom link styling
    a: ({ children, href, ...props }: any) => (
      <a
        href={href}
        className="text-[#07004D] dark:text-violet-300 hover:text-[#0a0668] dark:hover:text-violet-200 underline transition-colors"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {children}
      </a>
    ),

    // Custom horizontal rule
    hr: ({ ...props }: any) => (
      <hr className="my-4 border-gray-300 dark:border-gray-600" {...props} />
    ),

    // Custom strong/bold styling
    strong: ({ children, ...props }: any) => (
      <strong className="font-semibold text-gray-900 dark:text-gray-100" {...props}>
        {children}
      </strong>
    ),

    // Custom emphasis/italic styling
    em: ({ children, ...props }: any) => (
      <em className="italic text-gray-800 dark:text-gray-200" {...props}>
        {children}
      </em>
    ),
  }), []);

  // Render referenced message if present
  const renderReferencedMessage = () => {
    if (!referencedMessage) return null;

    const isReferencedUser = referencedMessage.sender === "user";

    return (
      <div className="mb-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border-l-4 border-gray-300 dark:border-gray-600">
        <div className="flex items-start gap-2 mb-2">
          <Quote className="h-3 w-3 text-gray-500 mt-0.5 flex-shrink-0" />
          <div className="flex items-center gap-2 flex-1">
            <div className="flex items-center gap-1">
              {isReferencedUser ? (
                <User className="h-3 w-3 text-slate-500" />
              ) : (
                <Bot className="h-3 w-3 text-[#07004D] dark:text-violet-300" />
              )}
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                {isReferencedUser ? "You" : "SwiftPro Assistant"}
              </span>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-500">
              {formatTime(referencedMessage.timestamp)}
            </span>
          </div>
        </div>
        <div className="text-sm text-gray-700 dark:text-gray-300 line-clamp-3">
          {referencedMessage.content.length > 150
            ? `${referencedMessage.content.substring(0, 150)}...`
            : referencedMessage.content}
        </div>
      </div>
    );
  };

  const renderAttachments = () =>
    attachments && attachments.length > 0 ? (
      <div className={cn("flex flex-wrap gap-2", content ? "mb-2" : "")}>
        {attachments.map((file) => (
          <span
            key={`${file.name}-${file.size}`}
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs",
              isUser
                ? "border-white/20 bg-white/10 text-white"
                : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            )}
          >
            <Paperclip className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="truncate font-medium">{file.name}</span>
            {file.size > 0 && (
              <span className="flex-shrink-0 opacity-70">
                {formatAttachmentSize(file.size)}
              </span>
            )}
          </span>
        ))}
      </div>
    ) : null;

  const renderMarkdown = () =>
    content ? (
      <div
        className={cn(
          "prose prose-sm max-w-none whitespace-normal leading-relaxed",
          isUser ? "prose-invert" : "dark:prose-invert"
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeHighlight, rehypeRaw]}
          components={markdownComponents}
        >
          {content}
        </ReactMarkdown>
      </div>
    ) : null;

  // User turn: a compact bubble on the right.
  if (isUser) {
    return (
      <div data-chat-message="user" className={cn("group flex flex-col items-end", className)}>
        <div className="max-w-[85%] min-w-0 break-words rounded-2xl rounded-br-md bg-[#07004D] px-4 py-2.5 text-sm text-white shadow-sm">
          {renderReferencedMessage()}
          {renderAttachments()}
          {renderMarkdown()}
        </div>
        <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
          <span>{formatTime(timestamp)}</span>
          <CheckCircle2 className="h-3 w-3" />
        </div>
      </div>
    );
  }

  // Assistant turn: no bubble, full column width, so A2UI surfaces (tables,
  // dashboards, confirm cards) get the whole panel instead of a narrow bubble.
  return (
    <div data-chat-message="ai" className={cn("group min-w-0", className)}>
      <div className="mb-1.5 flex items-center gap-2">
        <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg bg-[#07004D] font-quicksand text-xs font-bold text-white dark:bg-violet-500">
          S
        </div>
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          SwiftPro Assistant
        </span>
        <span className="text-[11px] text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
          {formatTime(timestamp)}
        </span>
      </div>

      <div className="min-w-0 break-words text-sm text-slate-900 dark:text-slate-100">
        {renderReferencedMessage()}
        {renderAttachments()}
        {renderMarkdown()}

        {/* A2UI surfaces, under the markdown, at full width */}
        {surfaces?.length ? (
          <div className="mt-3 space-y-3" data-testid="a2ui-surfaces">
            {surfaces.map((surface) => (
              <SurfaceErrorBoundary key={surface.surfaceId}>
                <A2uiSurface surface={surface} onAction={onSurfaceAction} />
              </SurfaceErrorBoundary>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
});

MessageContainer.displayName = "MessageContainer";

export default MessageContainer;
