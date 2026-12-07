import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { del, get, patch, post } from '@/lib/api';
import { formatDate } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  FullPageLoader,
  Input,
  Modal,
  PageHeader,
  Textarea,
} from '@/components/ui';
import type { Announcement } from '@/types';

const EMPTY = { title: '', body: '' };

export default function AdminAnnouncements() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState(EMPTY);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: () => get<{ announcements: Announcement[] }>('/admin/announcements'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = { title: form.title.trim(), body: form.body.trim() };
      return editing
        ? patch<{ announcement: Announcement }>(`/admin/announcements/${editing.id}`, payload)
        : post<{ announcement: Announcement }>('/admin/announcements', payload);
    },
    onSuccess: () => {
      refresh();
      setOpen(false);
      setEditing(null);
      setForm(EMPTY);
      toast.success(editing ? 'Announcement updated.' : 'Draft saved.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const publish = useMutation({
    mutationFn: (id: string) => post(`/admin/announcements/${id}/publish`),
    onSuccess: () => {
      refresh();
      toast.success('Announcement published to students.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/admin/announcements/${id}`),
    onSuccess: () => {
      refresh();
      toast.success('Announcement deleted.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setOpen(true);
  }

  function openEdit(announcement: Announcement) {
    setEditing(announcement);
    setForm({ title: announcement.title, body: announcement.body });
    setOpen(true);
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (form.title.trim().length < 3) {
      toast.error('Add a title of at least 3 characters.');
      return;
    }
    if (form.body.trim().length < 3) {
      toast.error('Write the announcement body.');
      return;
    }
    save.mutate();
  }

  if (isLoading) return <FullPageLoader label="Loading announcements…" />;

  const announcements = data?.announcements ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Announcements"
        description="Share wellness messages with students. Drafts stay private until you publish them."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> New announcement</Button>}
      />

      <Alert tone="info" title="Delivery">
        Publishing sends an in-app notification to active students. There is no email or push delivery in this build.
      </Alert>

      {announcements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" />}
          title="No announcements yet"
          description="Create a draft, review the wording, then publish it to students."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Write announcement</Button>}
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <Card key={announcement.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink">{announcement.title}</h2>
                    <Badge tone={announcement.status === 'published' ? 'emerald' : 'amber'}>{announcement.status}</Badge>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{announcement.body}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Created {formatDate(announcement.created_at)}
                    {announcement.published_at ? ` · Published ${formatDate(announcement.published_at)}` : ''}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(announcement)} title="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {announcement.status !== 'published' && (
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => publish.mutate(announcement.id)}
                      loading={publish.isPending && publish.variables === announcement.id}
                    >
                      <Send className="h-4 w-4" /> Publish
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(`Delete "${announcement.title}"?`)) remove.mutate(announcement.id);
                    }}
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit announcement' : 'New announcement'}
        description="Keep messages supportive and factual. Avoid promising medical outcomes."
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => submit()} loading={save.isPending}>{editing ? 'Save changes' : 'Save draft'}</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" htmlFor="a_title" required>
            <Input
              id="a_title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Wellness week starts Monday"
            />
          </Field>
          <Field label="Message" htmlFor="a_body" required>
            <Textarea
              id="a_body"
              rows={6}
              value={form.body}
              onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
              placeholder="Share what is happening, when, and how students can take part."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
