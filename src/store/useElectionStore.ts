import { create } from 'zustand';
import type { ArchiveComparisonRef } from '../types/election';
import { historyManager } from './storeHelpers';
import type { ElectionStoreState, StoreSliceContext } from './storeTypes';
import { createArchiveSlice } from './slices/archiveSlice';
import { createLocalSlice } from './slices/localSlice';
import { createParliamentarySlice } from './slices/parliamentarySlice';
import { createPresidentialSlice } from './slices/presidentialSlice';
import { createRulesAndPartiesSlice } from './slices/rulesAndPartiesSlice';
import { createScenarioAndHistorySlice } from './slices/scenarioAndHistorySlice';
import { createUiSlice } from './slices/uiSlice';

export type { ActiveEditorScope, CustomSelection, ElectionStoreState } from './storeTypes';

export const useElectionStore = create<ElectionStoreState>((set, get) => {
  const commit: StoreSliceContext['commit'] = (updater, coalesceKey) =>
    set((state) => {
      historyManager.push(state, coalesceKey);
      // Any What-If edit inside an archive election resets deltas to that election's own official result.
      const needsSelfRevert = Boolean(
        state.activeArchiveId && state.archiveComparisonId && state.archiveComparisonId !== 'self'
      );
      const effective = needsSelfRevert
        ? { ...state, archiveComparisonId: 'self' as ArchiveComparisonRef }
        : state;
      const patch = updater(effective);
      return {
        ...patch,
        ...(needsSelfRevert
          ? {
              archiveComparisonId: 'self' as ArchiveComparisonRef,
              baselineProjection: state.archiveSelfBaselineProjection,
              archiveComparisonProjection: null,
              archivePresComparisonProjection: null,
            }
          : {}),
        canUndo: historyManager.canUndo,
        canRedo: historyManager.canRedo,
      };
    });

  const ctx: StoreSliceContext = { set, get, commit };

  return {
    ...createUiSlice(ctx),
    ...createArchiveSlice(ctx),
    ...createParliamentarySlice(ctx),
    ...createRulesAndPartiesSlice(ctx),
    ...createPresidentialSlice(ctx),
    ...createLocalSlice(ctx),
    ...createScenarioAndHistorySlice(ctx),
  };
});

void useElectionStore.getState().initBaselines();
