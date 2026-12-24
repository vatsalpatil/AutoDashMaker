import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Check } from 'lucide-react';
import { writeStorage } from '@/hooks/useLocalStorage';
import { BRAND_NAME } from '@/lib/brand';

const prompt = (type: string, label: string) =>
  `Connect my ${label} data to ${BRAND_NAME} with the ${BRAND_NAME} MCP tools. Call describe_source_types for "${type}", ask me only for what is missing (read-only credentials), then call connect_source with import true and tell me which datasets you created.`;

/** For people who would rather have their own AI do the setup: copies a ready-made request for this source. */
export function AskAiButton({ type, label }: { type: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(prompt(type, label)).then(() => setCopied(true));
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-dashed px-3 py-1.5 text-xs text-muted-foreground">
      <Bot className="size-3.5 shrink-0 text-primary" />
      <span>Or let your AI connect it.</span>
      <button type="button" onClick={copy} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
        {copied ? <><Check className="size-3" /> Copied, paste it into your AI</> : 'Copy the request'}
      </button>
      <span className="flex-1" />
      <Link to="/settings" onClick={() => writeStorage('settings.tab', 'connect')} className="hover:text-foreground hover:underline">First time? Connect your AI</Link>
    </p>
  );
}
