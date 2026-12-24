import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { Button, Dialog } from '@/components/ui/kit';
import { BRAND_NAME } from '@/lib/brand';
import { writeStorage } from '@/hooks/useLocalStorage';

const PROMPT = `Use the ${BRAND_NAME} MCP tools to bring my data into ${BRAND_NAME}. Call "guide" first.
1. Look at the existing datasets and folders.
2. Ask which sources I have (database, cloud storage, Razorpay, Stripe, HubSpot, WooCommerce, an API…). Call describe_source_types for each.
3. Ask me only for the missing details (read-only keys), tell me before you send them, then connect_source and import into folders like "<Project>/<Area>". If data only lives on my computer, read it yourself and use upload_rows.
4. Show me the folder tree you created.`;

/** For people whose Claude / ChatGPT already reaches their database: a ready prompt that does the whole setup. */
export function AiConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(PROMPT).then(() => setCopied(true));
  return (
    <Dialog isOpen={open} onOpenChange={(o) => { if (!o) { setCopied(false); onClose(); } }}>
      <div className="flex w-[32rem] max-w-full flex-col gap-4 p-6">
        <div>
          <h2 className="text-lg font-semibold">Set up with your AI</h2>
          <p className="text-sm text-muted-foreground">Claude, ChatGPT or another assistant can connect your data sources, import the tables and file them into folders.</p>
        </div>
        <ol className="list-decimal pl-5 text-sm">
          <li>Connect your AI to {BRAND_NAME} once (Settings → Connect your AI).</li>
          <li>Paste this message into it.</li>
        </ol>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 text-xs">{PROMPT}</pre>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" label="Connect your AI" onClick={() => { writeStorage('settings.tab', 'connect'); onClose(); nav('/settings'); }} />
          <Button variant="primary" label={copied ? 'Copied' : 'Copy message'} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />} onClick={copy} />
        </div>
      </div>
    </Dialog>
  );
}
