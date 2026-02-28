import { useState, useCallback } from 'react';
import { Message, MessageSource } from '../types';
import { useAuthStore } from '../store/authStore';

export function useChat(conversationId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [sources, setSources] = useState<MessageSource[]>([]);
  const { accessToken } = useAuthStore();

  const sendMessage = useCallback(
    async (content: string) => {
      if (isStreaming) return;

      // Optimistically add user message
      const userMsg: Message = {
        id: crypto.randomUUID(),
        conversationId,
        role: 'USER',
        content,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, userMsg]);
      setIsStreaming(true);
      setStreamingContent('');
      setSources([]);

      try {
        const response = await fetch(`/api/chat/conversations/${conversationId}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ content }),
        });

        if (!response.ok) {
          throw new Error('Failed to send message');
        }

        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let fullContent = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.token) {
                  fullContent += data.token;
                  setStreamingContent(fullContent);
                }
                if (data.done) {
                  setSources(data.sources || []);
                  // Add assistant message to list
                  const assistantMsg: Message = {
                    id: crypto.randomUUID(),
                    conversationId,
                    role: 'ASSISTANT',
                    content: fullContent,
                    sources: data.sources,
                    createdAt: new Date().toISOString(),
                  };
                  setMessages(prev => [...prev, assistantMsg]);
                  setStreamingContent('');
                  setIsStreaming(false);
                }
                if (data.error) {
                  throw new Error(data.error);
                }
              } catch {
                // Skip malformed SSE lines
              }
            }
          }
        }
      } catch (error) {
        setIsStreaming(false);
        setStreamingContent('');
        const errMsg: Message = {
          id: crypto.randomUUID(),
          conversationId,
          role: 'ASSISTANT',
          content: 'Sorry, an error occurred. Please try again.',
          createdAt: new Date().toISOString(),
        };
        setMessages(prev => [...prev, errMsg]);
      }
    },
    [conversationId, accessToken, isStreaming],
  );

  const loadMessages = useCallback((initialMessages: Message[]) => {
    setMessages(initialMessages);
  }, []);

  return { messages, isStreaming, streamingContent, sources, sendMessage, loadMessages };
}
