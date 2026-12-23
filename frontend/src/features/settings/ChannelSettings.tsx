import { useState } from 'react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { ResourceList } from '@/components/common/ResourceList';
import { Badge, Button, Card, TextInput } from '@/components/ui/kit';
import { useApi } from '@/hooks/useApi';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';

interface Channel { id: string; kind: string; name: string; active: boolean; target: string; last_error?: string | null }

const KINDS: Record<string, { label: string; fields: [key: string, label: string][]; help: string }> = {
  email: { label: 'Email', fields: [], help: 'Sent to the email address you sign in with.' },
  slack: { label: 'Slack / Teams', fields: [['url', 'Incoming webhook URL']], help: 'Also works with n8n, Zapier and other webhook receivers.' },
  telegram: { label: 'Telegram', fields: [['bot_token', 'Bot token'], ['chat_id', 'Chat ID']], help: 'Create a bot with @BotFather, then send it a message.' },
  whatsapp: { label: 'WhatsApp', fields: [['account_sid', 'Twilio account SID'], ['auth_token', 'Twilio auth token'], ['sender', 'From number'], ['to', 'To number']], help: 'Uses your own Twilio account; Twilio charges per message.' },
};

/** Where alerts, reports and sync failures are sent besides the bell. */
export default function ChannelSettings() {
  const channels = useApi<Channel[]>('/channels');
  const [kind, setKind] = useState('slack');
  const [config, setConfig] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [add, adding] = useAsyncAction(async () => {
    await api.post('/channels', { kind, config });
    setConfig({});
    channels.reload();
  });
  const [act, acting] = useAsyncAction(async (id: string, what: 'test' | 'toggle' | 'delete') => {
    setNote(null);
    if (what === 'delete') await api.del(`/channels/${id}`);
    else await api.post(`/channels/${id}/${what}`).finally(channels.reload);
    if (what === 'test') setNote('Test message sent.');
    channels.reload();
  });
  const spec = KINDS[kind];

  return (
    <Card padding={4}>
      <h2 className="font-semibold">Send notifications to</h2>
      <p className="mb-3 text-sm text-muted-foreground">Alerts, reports and sync failures always show under the bell. Add a channel to get them elsewhere too.</p>
      <ErrorBanner message={adding.error ?? acting.error ?? channels.error} />
      {note && <p className="mb-2 text-sm text-primary">{note}</p>}
      <ResourceList items={channels.data ?? []} view="table" renderCard={() => null} empty={{ title: 'No channels yet' }}
        columns={[
          { header: 'Channel', cell: (c) => <><span className="font-medium">{c.name}</span>{!c.active && <Badge className="ml-2" variant="neutral" label="off" />}</> },
          { header: 'Sends to', className: 'text-muted-foreground', cell: (c) => c.target },
          { header: 'Last problem', className: 'text-xs text-destructive', cell: (c) => c.last_error ?? '' },
          { header: 'Actions', align: 'right', className: 'whitespace-nowrap', cell: (c) => (
            <div className="flex justify-end gap-2">
              <Button variant="secondary" label="Test" onClick={() => act(c.id, 'test')} isDisabled={acting.busy} />
              <Button variant="secondary" label={c.active ? 'Turn off' : 'Turn on'} onClick={() => act(c.id, 'toggle')} />
              <Button variant="secondary" label="Remove" onClick={() => act(c.id, 'delete')} />
            </div>
          ) },
        ]} />
      <div className="mt-4 flex flex-wrap gap-2">
        {Object.entries(KINDS).map(([k, v]) => <Button key={k} variant={k === kind ? 'primary' : 'secondary'} label={v.label} onClick={() => { setKind(k); setConfig({}); }} />)}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{spec.help}</p>
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        {spec.fields.map(([key, label]) => (
          <TextInput key={key} label={label} type={key.endsWith('token') ? 'password' : 'text'} value={config[key] ?? ''} onChange={(v) => setConfig((c) => ({ ...c, [key]: v }))} />
        ))}
      </div>
      <div className="mt-3">
        <Button variant="primary" label={adding.busy ? 'Adding…' : `Add ${spec.label}`} onClick={() => add()} isDisabled={adding.busy || spec.fields.some(([k]) => !config[k]?.trim())} />
      </div>
    </Card>
  );
}
