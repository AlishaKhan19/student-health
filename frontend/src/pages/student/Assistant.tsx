import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bot, Send, Sparkles, UserRound } from 'lucide-react';
import { get, post, tzOffset } from '@/lib/api';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
} from '@/components/ui';
import type { AssistantModelsResponse, AssistantReply, AssistantTurn } from '@/types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelLabel?: string;
}

const MODEL_STORAGE_KEY = 'student-health-assistant-model';
const FALLBACK_MODEL = 'openai/gpt-oss-120b';

const SUGGESTIONS = [
  'How much water have I logged this week?',
  'How consistent has my exercise been?',
  'What habits should I focus on?',
  'How is my BMI trending?',
  'Give me a simple weekly wellness plan.',
];

function buildHistory(messages: Message[]): AssistantTurn[] {
  return messages
    .filter((message) => message.id !== 'welcome' && !message.id.startsWith('assistant-error-'))
    .slice(-8)
    .map(({ role, content }) => ({ role, content }));
}

export default function Assistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello. I can help you understand the wellness data you have recorded — water, exercise, meals, habits and measurements. Ask me a question, or choose a suggestion below.',
    },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const modelsQuery = useQuery({
    queryKey: ['assistant-models'],
    queryFn: () => get<AssistantModelsResponse>('/assistant/models'),
  });

  const models = modelsQuery.data?.models ?? [];
  const defaultModel = modelsQuery.data?.defaultModel ?? FALLBACK_MODEL;
  const enabled = modelsQuery.data?.enabled ?? false;

  const [savedModel, setSavedModel] = useState<string | null>(() => {
    try {
      return localStorage.getItem(MODEL_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const selectedModel = models.find((model) => model.id === savedModel)?.id ?? defaultModel;
  const selectedMeta = models.find((model) => model.id === selectedModel);

  function changeModel(id: string) {
    setSavedModel(id);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      // Browsers with storage disabled still work for this session.
    }
  }

  const send = useMutation({
    mutationFn: ({ message, history }: { message: string; history: AssistantTurn[] }) =>
      post<AssistantReply>('/assistant/message', {
        message,
        model: selectedModel,
        tzOffset: tzOffset(),
        history,
      }),
    onSuccess: (result) => {
      const label = models.find((model) => model.id === result.model)?.label ?? result.model;
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          modelLabel: label,
        },
      ]);
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    },
    onError: (error: Error) => {
      setMessages((current) => [
        ...current,
        {
          id: `assistant-error-${Date.now()}`,
          role: 'assistant',
          content: `I could not answer that just now. ${error.message}`,
        },
      ]);
    },
  });

  function submit(event?: FormEvent, preset?: string) {
    event?.preventDefault();
    const text = (preset ?? input).trim();
    if (!text || send.isPending || !enabled) return;
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', content: text }]);
    setInput('');
    send.mutate({ message: text, history: buildHistory(messages) });
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
  }

  const categories = [...new Set(models.map((model) => model.category))];
  const unavailable = !modelsQuery.isLoading && (modelsQuery.isError || !enabled);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Health assistant"
        description="Ask questions about your own recorded wellness data. Answers are AI-generated general information, never medical advice."
      />

      <Alert tone="warning" title="Not a medical service">
        AI answers can be inaccurate. This assistant does not diagnose conditions, interpret symptoms or replace a clinician. For anything urgent or personal, contact your campus health service.
      </Alert>

      {unavailable && (
        <Alert tone="error" title="AI assistant unavailable">
          {modelsQuery.isError
            ? 'Assistant settings could not be loaded. Check that the backend is running, then refresh the page.'
            : 'No AI key is configured on the server. Ask an administrator to set AI_API_KEY before using the assistant.'}
        </Alert>
      )}

      <Card className="flex h-[62vh] min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <Bot className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Wellness assistant</p>
              <p className="text-[11px] text-slate-500">Grounded in your logged records</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2">
              <div className="w-48">
                <Select
                  value={selectedModel}
                  onChange={(event) => changeModel(event.target.value)}
                  disabled={modelsQuery.isLoading || !enabled || send.isPending}
                  aria-label="Choose AI model"
                  className="h-9 py-1 text-xs"
                >
                  {categories.map((category) => (
                    <optgroup key={category} label={category}>
                      {models
                        .filter((model) => model.category === category)
                        .map((model) => (
                          <option key={model.id} value={model.id} title={model.description}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </Select>
              </div>
              <Badge tone={enabled ? 'teal' : 'slate'}>{enabled ? 'AI' : 'Unavailable'}</Badge>
            </div>
            <p className="max-w-56 truncate text-[10px] text-slate-500">
              {selectedMeta?.description ?? 'Choose a model'}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex items-start gap-2.5 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                  message.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {message.role === 'user' ? <UserRound className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              </span>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  message.role === 'user'
                    ? 'rounded-tr-sm bg-emerald-600 text-white'
                    : 'rounded-tl-sm bg-slate-50 text-slate-700'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
                {message.modelLabel && (
                  <p className="mt-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    {message.modelLabel}
                  </p>
                )}
              </div>
            </div>
          ))}
          {send.isPending && (
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 animate-pulse place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="rounded-2xl rounded-tl-sm bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500">
                Thinking with {selectedMeta?.label ?? 'AI'}…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => submit(undefined, suggestion)}
                disabled={send.isPending || !enabled}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="flex gap-2">
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about your water, exercise, habits or measurements…"
              aria-label="Message the wellness assistant"
              maxLength={1000}
              disabled={!enabled}
            />
            <Button type="submit" loading={send.isPending} disabled={!enabled} aria-label="Send message">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
