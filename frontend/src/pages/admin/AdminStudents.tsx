import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, ShieldBan, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { get, patch } from '@/lib/api';
import { formatDate, initials } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  FullPageLoader,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import type { StudentRow } from '@/types';

interface StudentsResponse {
  students: StudentRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface StudentDetail {
  student: StudentRow & { date_of_birth: string | null };
  counts: { goals: number; challenges: number };
}

export default function AdminStudents() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-students', applied, status, page],
    queryFn: () =>
      get<StudentsResponse>(
        `/admin/students?search=${encodeURIComponent(applied)}&status=${status}&page=${page}&pageSize=10`,
      ),
  });

  const detail = useQuery({
    queryKey: ['admin-student', selected],
    queryFn: () => get<StudentDetail>(`/admin/students/${selected}`),
    enabled: Boolean(selected),
  });

  const setStatusFor = useMutation({
    mutationFn: ({ id, next }: { id: string; next: 'active' | 'suspended' }) =>
      patch(`/admin/students/${id}/status`, { status: next }),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-students'] });
      queryClient.invalidateQueries({ queryKey: ['admin-student'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      toast.success(variables.next === 'suspended' ? 'Account suspended.' : 'Account reactivated.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setApplied(search.trim());
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student management"
        description="Find accounts, review basic details and manage access. Health records themselves stay private."
      />

      <Card className="p-4">
        <form onSubmit={applySearch} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Search students" htmlFor="search" className="flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, student ID or email"
                className="pl-9"
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="status" className="sm:w-40">
            <Select
              id="status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as typeof status);
                setPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </Select>
          </Field>
          <Button type="submit" variant="secondary">Apply</Button>
        </form>
      </Card>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : !data || data.students.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No students match"
          description="Try a different search term or status filter."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50/80 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Student ID</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.students.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {student.avatar_url ? (
                          <img src={student.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                            {initials(student.full_name)}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{student.full_name}</p>
                          <p className="truncate text-xs text-slate-500">{student.university_email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{student.student_id}</td>
                    <td className="px-4 py-3">
                      <Badge tone={student.status === 'active' ? 'emerald' : 'rose'}>{student.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(student.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setSelected(student.id)}>
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setStatusFor.mutate({
                              id: student.id,
                              next: student.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          aria-label={student.status === 'active' ? 'Suspend account' : 'Reactivate account'}
                          title={student.status === 'active' ? 'Suspend account' : 'Reactivate account'}
                        >
                          {student.status === 'active' ? (
                            <ShieldBan className="h-4 w-4 text-rose-500" />
                          ) : (
                            <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            <p>
              Page {data.pagination.page} of {data.pagination.totalPages} · {data.pagination.total} student
              {data.pagination.total === 1 ? '' : 's'}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Student account"
        description="Basic account information only — no individual health records are available to administrators."
        wide
        footer={<Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>}
      >
        {detail.isLoading || !detail.data ? (
          <div className="space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-sm font-bold text-emerald-800">
                {initials(detail.data.student.full_name)}
              </span>
              <div>
                <p className="font-semibold text-ink">{detail.data.student.full_name}</p>
                <p className="text-xs text-slate-500">{detail.data.student.university_email}</p>
              </div>
              <Badge tone={detail.data.student.status === 'active' ? 'emerald' : 'rose'} className="ml-auto">
                {detail.data.student.status}
              </Badge>
            </div>
            <dl className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Student ID</dt>
                <dd className="text-sm font-medium text-slate-800">{detail.data.student.student_id}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Joined</dt>
                <dd className="text-sm font-medium text-slate-800">{formatDate(detail.data.student.created_at)}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Goals created</dt>
                <dd className="text-sm font-medium text-slate-800">{detail.data.counts.goals}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Challenges joined</dt>
                <dd className="text-sm font-medium text-slate-800">{detail.data.counts.challenges}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={detail.data.student.status === 'active' ? 'danger' : 'primary'}
                onClick={() =>
                  setStatusFor.mutate({
                    id: detail.data!.student.id,
                    next: detail.data!.student.status === 'active' ? 'suspended' : 'active',
                  })
                }
                loading={setStatusFor.isPending}
              >
                {detail.data.student.status === 'active' ? (
                  <><ShieldBan className="h-4 w-4" /> Suspend account</>
                ) : (
                  <><ShieldCheck className="h-4 w-4" /> Reactivate account</>
                )}
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Suspending an account blocks sign-in. It does not delete any data. The student’s health entries remain
              private throughout.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
