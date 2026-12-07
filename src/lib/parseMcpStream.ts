import type { A2uiEventPayload } from "@/components/layouts/AIChatWidget/a2ui/surfaceStore";

export interface McpDocument {
  filename: string;
  contentType: string;
  contentBase64: string;
  size: number;
}

// Parse the MCP integration server's named-event SSE stream.
export const parseMcpStream = async (
  response: Response,
  onContent: (text: string) => void,
  onTool?: (phase: 'start' | 'end', tool: string) => void,
  onDocument?: (doc: McpDocument) => void,
  onSurface?: (payload: A2uiEventPayload) => void
) => {
  const reader = response.body?.getReader();
  if (!reader) {
    const data = await response.json();
    const direct = data?.choices?.[0]?.message?.content ?? '';
    if (direct) onContent(direct);
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (!line.startsWith('data:')) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') continue;
      let p: any;
      try { p = JSON.parse(raw); } catch { continue; }

      switch (currentEvent) {
        case 'content':
          if (typeof p.content === 'string') onContent(p.content);
          break;
        case 'tool_start':
        case 'tool_cached':
          if (p.tool) onTool?.('start', p.tool);
          break;
        case 'tool_result':
        case 'tool_error':
          if (p.tool) onTool?.('end', p.tool);
          break;
        case 'document_ready':
          // Binary export (PDF/DOCX) arrives inline as base64, ahead of the
          // AI's text reply. Hand the whole payload to the caller to decode
          // and deliver — the parser itself stays side-effect free.
          if (typeof p.contentBase64 === 'string' && p.filename) {
            onDocument?.({
              filename: p.filename,
              contentType: p.contentType,
              contentBase64: p.contentBase64,
              size: p.size,
            });
          }
          break;
        case 'a2ui':
          // Generative UI surface (A2UI v1.0). Only the shape is checked here;
          // the surface reducer validates each message.
          if (p && typeof p === 'object' && Array.isArray(p.messages)) {
            onSurface?.(p);
          }
          break;
      }
    }
  }
};
