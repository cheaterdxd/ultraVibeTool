import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ActivityLog,
  BLUEPRINT_LIMITS,
  LaunchType,
  LogAction,
  ProjectDraft,
  ProjectStatus,
  VibeProject,
} from '../types/project';
import { sanitizeProjectDraft, SEED_LOGS, SEED_PROJECTS } from '../utils/launcher';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';

const LOCAL_PROJECTS_KEY = 'vibedock.projects.v1';
const LOCAL_LOGS_KEY = 'vibedock.logs.v1';

function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function useProjectsStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<VibeProject[]>(() =>
    readLocalStorage<VibeProject[]>(LOCAL_PROJECTS_KEY, SEED_PROJECTS)
  );
  const [logs, setLogs] = useState<ActivityLog[]>(() =>
    readLocalStorage<ActivityLog[]>(LOCAL_LOGS_KEY, SEED_LOGS)
  );
  const [loadingCloud, setLoadingCloud] = useState(false);

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Persist local mode changes to localStorage
  useEffect(() => {
    if (authReady && !user) {
      writeLocalStorage(LOCAL_PROJECTS_KEY, projects);
    }
  }, [authReady, user, projects]);

  useEffect(() => {
    if (authReady && !user) {
      writeLocalStorage(LOCAL_LOGS_KEY, logs);
    }
  }, [authReady, user, logs]);

  // Subscribe to Firestore when authenticated and verified
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady) return;

    if (!uid || !emailVerified) {
      setProjects(readLocalStorage<VibeProject[]>(LOCAL_PROJECTS_KEY, SEED_PROJECTS));
      setLogs(readLocalStorage<ActivityLog[]>(LOCAL_LOGS_KEY, SEED_LOGS));
      setLoadingCloud(false);
      return;
    }

    setLoadingCloud(true);
    const projectsPath = `users/${uid}/projects`;
    const logsPath = `users/${uid}/logs`;

    const projectsQuery = query(
      collection(db, projectsPath),
      where('ownerId', '==', uid),
      limit(50)
    );

    const logsQuery = query(
      collection(db, logsPath),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubProjects = onSnapshot(
      projectsQuery,
      (snapshot) => {
        const list: VibeProject[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            description: String(data.description ?? ''),
            launchType: (data.launchType as LaunchType) ?? 'terminal',
            target: String(data.target ?? ''),
            workingDir: String(data.workingDir ?? ''),
            args: String(data.args ?? ''),
            port: String(data.port ?? ''),
            category: data.category ?? 'Web App',
            icon: data.icon ?? 'terminal',
            status: (data.status as ProjectStatus) ?? 'idle',
            pinned: Boolean(data.pinned),
            launchCount: typeof data.launchCount === 'number' ? data.launchCount : 0,
            lastLaunchedAt: String(data.lastLaunchedAt ?? ''),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        setProjects(list);
        setLoadingCloud(false);
      },
      (error) => {
        setLoadingCloud(false);
        handleFirestoreError(error, OperationType.LIST, projectsPath);
      }
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const list: ActivityLog[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            projectId: String(data.projectId ?? ''),
            projectName: String(data.projectName ?? ''),
            launchType: (data.launchType as LaunchType) ?? 'terminal',
            action: (data.action as LogAction) ?? 'start',
            detail: String(data.detail ?? ''),
            createdAt: toIsoString(data.createdAt),
          };
        });
        setLogs(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      }
    );

    return () => {
      unsubProjects();
      unsubLogs();
    };
  }, [authReady, uid, emailVerified]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Không thể đăng nhập Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Không thể hoàn tất đăng nhập Google. Vui lòng thử lại.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const recordLog = useCallback(
    async (entry: {
      projectId: string;
      projectName: string;
      launchType: LaunchType;
      action: LogAction;
      detail: string;
    }) => {
      const safeDetail = entry.detail.trim().slice(0, BLUEPRINT_LIMITS.DETAIL_MAX) || 'Thực thi thao tác';
      const safeName = entry.projectName.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX) || 'Dự án';
      const logId = makeDocId('log');
      const currentUser = userRef.current;

      if (!currentUser || !currentUser.emailVerified) {
        const localLog: ActivityLog = {
          id: logId,
          projectId: entry.projectId,
          projectName: safeName,
          launchType: entry.launchType,
          action: entry.action,
          detail: safeDetail,
          createdAt: new Date().toISOString(),
        };
        setLogs((prev) => [localLog, ...prev].slice(0, 50));
        return;
      }

      const path = `users/${currentUser.uid}/logs/${logId}`;
      try {
        await setDoc(doc(db, 'users', currentUser.uid, 'logs', logId), {
          ownerId: currentUser.uid,
          projectId: entry.projectId.replace(/[^a-zA-Z0-9_-]/g, '') || 'app',
          projectName: safeName,
          launchType: entry.launchType,
          action: entry.action,
          detail: safeDetail,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    []
  );

  const createProject = useCallback(async (rawDraft: ProjectDraft): Promise<VibeProject> => {
    const draft = sanitizeProjectDraft(rawDraft);
    const id = makeDocId('proj');
    const nowIso = new Date().toISOString();
    const currentUser = userRef.current;

    const created: VibeProject = {
      id,
      ownerId: currentUser?.uid,
      ...draft,
      launchCount: 0,
      lastLaunchedAt: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (!currentUser || !currentUser.emailVerified) {
      setProjects((prev) => [created, ...prev]);
      return created;
    }

    const path = `users/${currentUser.uid}/projects/${id}`;
    try {
      await setDoc(doc(db, 'users', currentUser.uid, 'projects', id), {
        ownerId: currentUser.uid,
        name: draft.name,
        description: draft.description,
        launchType: draft.launchType,
        target: draft.target,
        workingDir: draft.workingDir,
        args: draft.args,
        port: draft.port,
        category: draft.category,
        icon: draft.icon,
        status: draft.status,
        pinned: draft.pinned,
        launchCount: 0,
        lastLaunchedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return created;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }, []);

  const updateProject = useCallback(async (id: string, rawDraft: ProjectDraft): Promise<void> => {
    const draft = sanitizeProjectDraft(rawDraft);
    const nowIso = new Date().toISOString();
    const currentUser = userRef.current;

    if (!currentUser || !currentUser.emailVerified) {
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...draft, updatedAt: nowIso } : p))
      );
      return;
    }

    const path = `users/${currentUser.uid}/projects/${id}`;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid, 'projects', id), {
        name: draft.name,
        description: draft.description,
        launchType: draft.launchType,
        target: draft.target,
        workingDir: draft.workingDir,
        args: draft.args,
        port: draft.port,
        category: draft.category,
        icon: draft.icon,
        status: draft.status,
        pinned: draft.pinned,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const updateProjectRuntime = useCallback(
    async (
      project: VibeProject,
      nextStatus: ProjectStatus,
      incrementLaunch = false
    ): Promise<void> => {
      const nowIso = new Date().toISOString();
      const nextCount = incrementLaunch ? project.launchCount + 1 : project.launchCount;
      const nextLastLaunched = incrementLaunch ? nowIso : project.lastLaunchedAt;
      const currentUser = userRef.current;

      if (!currentUser || !currentUser.emailVerified) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === project.id
              ? {
                  ...p,
                  status: nextStatus,
                  launchCount: nextCount,
                  lastLaunchedAt: nextLastLaunched,
                  updatedAt: nowIso,
                }
              : p
          )
        );
        return;
      }

      const path = `users/${currentUser.uid}/projects/${project.id}`;
      try {
        await updateDoc(doc(db, 'users', currentUser.uid, 'projects', project.id), {
          status: nextStatus,
          launchCount: nextCount,
          lastLaunchedAt: nextLastLaunched,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    []
  );

  const togglePinProject = useCallback(async (project: VibeProject): Promise<void> => {
    const nextPinned = !project.pinned;
    const nowIso = new Date().toISOString();
    const currentUser = userRef.current;

    if (!currentUser || !currentUser.emailVerified) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === project.id ? { ...p, pinned: nextPinned, updatedAt: nowIso } : p
        )
      );
      return;
    }

    const path = `users/${currentUser.uid}/projects/${project.id}`;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid, 'projects', project.id), {
        pinned: nextPinned,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const deleteProject = useCallback(async (id: string): Promise<void> => {
    const currentUser = userRef.current;
    if (!currentUser || !currentUser.emailVerified) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      return;
    }

    const path = `users/${currentUser.uid}/projects/${id}`;
    try {
      await deleteDoc(doc(db, 'users', currentUser.uid, 'projects', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  const clearLogs = useCallback(async (): Promise<void> => {
    const currentUser = userRef.current;
    if (!currentUser || !currentUser.emailVerified) {
      setLogs([]);
      return;
    }

    const path = `users/${currentUser.uid}/logs`;
    try {
      const batch = writeBatch(db);
      logs.forEach((item) => {
        batch.delete(doc(db, 'users', currentUser.uid, 'logs', item.id));
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [logs]);

  const seedSampleProjectsToCloud = useCallback(async (): Promise<void> => {
    const currentUser = userRef.current;
    if (!currentUser || !currentUser.emailVerified) {
      setProjects(SEED_PROJECTS);
      return;
    }

    const path = `users/${currentUser.uid}/projects`;
    try {
      const batch = writeBatch(db);
      SEED_PROJECTS.forEach((p) => {
        const ref = doc(db, 'users', currentUser.uid, 'projects', p.id);
        batch.set(ref, {
          ownerId: currentUser.uid,
          name: p.name,
          description: p.description,
          launchType: p.launchType,
          target: p.target,
          workingDir: p.workingDir,
          args: p.args,
          port: p.port,
          category: p.category,
          icon: p.icon,
          status: p.status,
          pinned: p.pinned,
          launchCount: p.launchCount,
          lastLaunchedAt: p.lastLaunchedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, []);

  return {
    user,
    authReady,
    authBusy,
    authError,
    isCloudSynced: Boolean(user && user.emailVerified),
    loadingCloud,
    projects,
    logs,
    signInWithGoogle,
    signOutUser,
    createProject,
    updateProject,
    updateProjectRuntime,
    togglePinProject,
    deleteProject,
    recordLog,
    clearLogs,
    seedSampleProjectsToCloud,
  };
}
