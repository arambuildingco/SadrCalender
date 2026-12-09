import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import { Avatar, Badge, EmptyState, ErrorNote, Field, Loading, Modal, Progress } from '../components/ui';
import { ChevronRight, PlusIcon, TaskIcon, TrashIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useLoader } from '../hooks/useLoader';
import { api, apiList, errorMessage } from '../lib/api';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  PROJECT_ROLE_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_TONES,
  ROLE_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  formatCurrency,
} from '../lib/format';
import { formatJalali, toFa } from '../lib/jalali';
import type { Project, User } from '../lib/types';

export function ProjectDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState('');
  const [memberRole, setMemberRole] = useState('MEMBER');
  const [candidates, setCandidates] = useState<User[]>([]);
  const [memberError, setMemberError] = useState('');
  const [busy, setBusy] = useState(false);

  const { data: project, loading, error, reload } = useLoader<Project>(
    () => api<Project>(`/api/projects/${id}`),
    [id],
  );

  const canManage = user?.role !== 'CLIENT';
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!addingMember || !canManage) return;
    apiList<User>('/api/users?pageSize=100')
      .then((result) => setCandidates(result.items))
      .catch(() => setCandidates([]));
  }, [addingMember, canManage]);

  if (loading) return <Loading />;
  if (error) return <ErrorNote message={error} />;
  if (!project) return null;

  const memberIds = new Set(project.members.map((member) => member.userId));
  const availableUsers = candidates.filter((candidate) => !memberIds.has(candidate.id));

  const addMember = async () => {
    if (!memberToAdd) return;
    setMemberError('');
    setBusy(true);
    try {
      await api(`/api/projects/${project.id}/members`, {
        method: 'POST',
        body: { userId: memberToAdd, roleOnProject: memberRole },
      });
      setAddingMember(false);
      setMemberToAdd('');
      reload();
    } catch (err) {
      setMemberError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (userId: string, name: string) => {
    if (!window.confirm(`عضویت «${name}» در این پروژه حذف شود؟`)) return;
    try {
      await api(`/api/projects/${project.id}/members/${userId}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      window.alert(errorMessage(err));
    }
  };

  const deleteProject = async () => {
    if (!window.confirm(`پروژه «${project.name}» و همه تسک‌ها و گزارش‌های آن حذف می‌شود. ادامه می‌دهید؟`)) {
      return;
    }
    try {
      await api(`/api/projects/${project.id}`, { method: 'DELETE' });
      navigate('/projects');
    } catch (err) {
      window.alert(errorMessage(err));
    }
  };

  const tasks = project.tasks ?? [];

  return (
    <div className="stack">
      <Link to="/projects" className="row small muted" style={{ gap: 4 }}>
        <ChevronRight width={14} height={14} /> بازگشت به پروژه‌ها
      </Link>

      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="page-title">{project.name}</div>
            <Badge tone={PROJECT_STATUS_TONES[project.status]}>
              {PROJECT_STATUS_LABELS[project.status]}
            </Badge>
            <Badge tone={PRIORITY_TONES[project.priority]}>{PRIORITY_LABELS[project.priority]}</Badge>
          </div>
          <div className="page-desc num" dir="ltr" style={{ textAlign: 'right' }}>
            {project.code}
          </div>
        </div>
        <div className="row wrap">
          {canManage ? (
            <>
              <button type="button" className="btn btn-soft" onClick={() => setEditing(true)}>
                ویرایش پروژه
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setCreatingTask(true)}>
                <PlusIcon width={16} height={16} /> تسک جدید
              </button>
            </>
          ) : null}
          {isAdmin ? (
            <button type="button" className="btn btn-danger" onClick={deleteProject}>
              <TrashIcon width={15} height={15} /> حذف
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>تسک‌ها</h3>
              <span className="tiny muted">{toFa(tasks.length)} تسک</span>
            </div>
            {tasks.length === 0 ? (
              <EmptyState
                title="تسکی ثبت نشده است"
                description={canManage ? 'اولین تسک پروژه را ایجاد کنید' : undefined}
                icon={<TaskIcon />}
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>عنوان</th>
                      <th>مسئول</th>
                      <th>وضعیت</th>
                      <th>سررسید</th>
                      <th style={{ width: 130 }}>پیشرفت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.id}>
                        <td>
                          <Link to={`/tasks/${task.id}`} className="strong">
                            {task.title}
                          </Link>
                          <div className="tiny muted">
                            {toFa(task.steps.filter((step) => step.isDone).length)} از{' '}
                            {toFa(task.steps.length)} مرحله
                          </div>
                        </td>
                        <td>
                          {task.assignee ? (
                            <span className="row" style={{ gap: 6 }}>
                              <Avatar
                                name={task.assignee.fullName}
                                url={task.assignee.avatarUrl}
                                size="sm"
                              />
                              <span className="small">{task.assignee.fullName}</span>
                            </span>
                          ) : (
                            <span className="muted small">—</span>
                          )}
                        </td>
                        <td>
                          <Badge tone={TASK_STATUS_TONES[task.status]}>
                            {TASK_STATUS_LABELS[task.status]}
                          </Badge>
                        </td>
                        <td className="small">{formatJalali(task.dueDate)}</td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <div className="flex-1">
                              <Progress value={task.progress} />
                            </div>
                            <span className="tiny muted num">{toFa(task.progress)}٪</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h3>درباره پروژه</h3>
            </div>
            <div className="card-body">
              <p className="soft" style={{ whiteSpace: 'pre-line' }}>
                {project.description || 'توضیحی ثبت نشده است.'}
              </p>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>اطلاعات پروژه</h3>
              <span className="num small strong">{toFa(project.progress)}٪</span>
            </div>
            <div className="card-body">
              <Progress value={project.progress} />
              <dl className="kv" style={{ marginTop: 16 }}>
                <dt>کارفرما</dt>
                <dd>{project.client?.fullName ?? '—'}</dd>
                <dt>مدیر/ایجادکننده</dt>
                <dd>{project.createdBy.fullName}</dd>
                <dt>شروع</dt>
                <dd>{formatJalali(project.startDate)}</dd>
                <dt>پایان</dt>
                <dd>{formatJalali(project.endDate)}</dd>
                <dt>بودجه</dt>
                <dd>{formatCurrency(project.budget)}</dd>
                <dt>محل اجرا</dt>
                <dd>{project.location || '—'}</dd>
                <dt>گزارش‌ها</dt>
                <dd>{toFa(project._count.reports)} گزارش</dd>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>اعضای تیم</h3>
              {canManage ? (
                <button type="button" className="link-btn" onClick={() => setAddingMember(true)}>
                  افزودن عضو
                </button>
              ) : null}
            </div>
            {project.members.length === 0 ? (
              <EmptyState title="عضوی ثبت نشده است" />
            ) : (
              <div>
                {project.members.map((member) => (
                  <div key={member.id} className="list-item">
                    <Avatar name={member.user.fullName} url={member.user.avatarUrl} size="sm" />
                    <div className="flex-1">
                      <div className="small strong truncate">{member.user.fullName}</div>
                      <div className="tiny muted">
                        {PROJECT_ROLE_LABELS[member.roleOnProject]}
                        {member.user.jobTitle ? ` · ${member.user.jobTitle}` : ''}
                      </div>
                    </div>
                    {canManage ? (
                      <button
                        type="button"
                        className="link-btn danger"
                        onClick={() => removeMember(member.userId, member.user.fullName)}
                      >
                        حذف
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {editing ? (
        <ProjectFormModal
          project={project}
          onClose={() => setEditing(false)}
          onSaved={() => reload()}
        />
      ) : null}

      {creatingTask ? (
        <TaskFormModal
          projectId={project.id}
          members={project.members.map((member) => member.user)}
          onClose={() => setCreatingTask(false)}
          onSaved={() => reload()}
        />
      ) : null}

      {addingMember ? (
        <Modal
          title="افزودن عضو به پروژه"
          onClose={() => setAddingMember(false)}
          footer={
            <>
              <button type="button" className="btn btn-primary" onClick={addMember} disabled={busy || !memberToAdd}>
                {busy ? 'در حال افزودن…' : 'افزودن'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setAddingMember(false)}>
                انصراف
              </button>
            </>
          }
        >
          <div className="stack">
            {memberError ? <ErrorNote message={memberError} /> : null}
            <Field label="کاربر">
              <select value={memberToAdd} onChange={(event) => setMemberToAdd(event.target.value)}>
                <option value="">— انتخاب کاربر —</option>
                {availableUsers.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.fullName} ({ROLE_LABELS[candidate.role]})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="نقش در پروژه">
              <select value={memberRole} onChange={(event) => setMemberRole(event.target.value)}>
                {Object.entries(PROJECT_ROLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
