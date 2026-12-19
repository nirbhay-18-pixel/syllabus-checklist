import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getBrowserStorage,
  loadOrbitState,
  persistState,
  resetExamProgress,
  setSettings as setSettingsState,
  updateChapter as updateChapterState,
  updateCommonTopic as updateCommonTopicState,
  type ChapterPatch,
  type CommonPatch,
  type StorageLike,
} from '../lib/storage';
import type { CommonTopic, ExamCode, FlatChapter, OrbitSettings, OrbitState } from '../lib/types';

export interface OrbitActions {
  updateChapter: (exam: ExamCode, chapter: FlatChapter, patch: ChapterPatch) => void;
  updateCommonTopic: (topic: CommonTopic, patch: CommonPatch) => void;
  resetExam: (exam: ExamCode) => void;
  setSettings: (patch: Partial<OrbitSettings>) => void;
  replaceState: (next: OrbitState) => void;
}

export function useOrbit(): {
  state: OrbitState;
  storageOk: boolean;
  actions: OrbitActions;
} {
  const storageRef = useRef<StorageLike | null>(getBrowserStorage());
  const [state, setState] = useState<OrbitState>(() => loadOrbitState(storageRef.current));
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    const ok = persistState(storageRef.current, state);
    setStorageOk(ok);
  }, [state]);

  const updateChapter = useCallback((exam: ExamCode, chapter: FlatChapter, patch: ChapterPatch) => {
    setState((previous) => updateChapterState(previous, exam, chapter, patch));
  }, []);

  const updateCommonTopic = useCallback((topic: CommonTopic, patch: CommonPatch) => {
    setState((previous) => updateCommonTopicState(previous, topic, patch));
  }, []);

  const resetExam = useCallback((exam: ExamCode) => {
    setState((previous) => resetExamProgress(previous, exam));
  }, []);

  const setSettings = useCallback((patch: Partial<OrbitSettings>) => {
    setState((previous) => setSettingsState(previous, patch));
  }, []);

  const replaceState = useCallback((next: OrbitState) => {
    setState(next);
  }, []);

  return {
    state,
    storageOk,
    actions: { updateChapter, updateCommonTopic, resetExam, setSettings, replaceState },
  };
}
