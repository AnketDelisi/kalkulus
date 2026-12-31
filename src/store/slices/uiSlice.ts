import { isArchiveAbroadUiEnabled, isArchiveIlceDrilldownEnabled } from '../../data/archiveRegistry';
import {
  loadSavedLanguage,
  loadSavedTheme,
  saveLanguagePreference,
  toggleThemePreference,
} from '../../utils/uiPreferences';
import type { ElectionStoreState, StoreSliceContext } from '../storeTypes';

type UiKeys =
  | 'lang'
  | 'theme'
  | 'electionMode'
  | 'mapLayer'
  | 'mapColorMode'
  | 'mapFocusEntityId'
  | 'zoomedProvinceId'
  | 'activeScope'
  | 'multiSelectMode'
  | 'customSelection'
  | 'setLanguage'
  | 'toggleTheme'
  | 'setElectionMode'
  | 'setMapLayer'
  | 'setMapColorMode'
  | 'setMapFocusEntityId'
  | 'setZoomedProvinceId'
  | 'setActiveScope'
  | 'setMultiSelectMode'
  | 'toggleCustomSelectionProvince'
  | 'toggleCustomSelectionDistrict'
  | 'toggleCustomSelectionIlce'
  | 'setCustomSelection'
  | 'clearCustomSelection';

export function createUiSlice({ set, get }: StoreSliceContext): Pick<ElectionStoreState, UiKeys> {
  return {
    lang: loadSavedLanguage(),
    theme: loadSavedTheme(),
    electionMode: 'parliamentary',
    mapLayer: '87_district',
    mapColorMode: 'leader',
    mapFocusEntityId: null,
    zoomedProvinceId: null,
    activeScope: { type: 'national' },
    multiSelectMode: false,
    customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },

  setLanguage: (lang) => {
    saveLanguagePreference(lang);
    set({ lang });
  },

  toggleTheme: () =>
    set((state) => ({
      theme: toggleThemePreference(state.theme),
    })),

  setElectionMode: (mode) => {
    if (get().activeArchiveId !== null) {
      get().exitArchiveMode();
    }
    set((state) => {
      let mapLayer = state.mapLayer;
      let mapColorMode = state.mapColorMode;
      if (mode !== 'parliamentary' && mapLayer === '87_district') {
        mapLayer = '81_il';
      }
      if (mode === 'local' && mapLayer === 'abroad_world') {
        mapLayer = '81_il';
      }
      if (mode !== 'parliamentary' && (mapColorMode === 'alliance' || mapColorMode === 'swing')) {
        mapColorMode = 'leader';
      }
      if (mode !== 'local' && mapColorMode === 'flips') {
        mapColorMode = 'leader';
      }
      const activeScope =
        mode !== 'parliamentary' && state.activeScope.type === 'district'
          ? { type: 'national' as const }
          : mode === 'local' &&
            (state.activeScope.type === 'abroad' || state.activeScope.type === 'abroadCountry')
          ? { type: 'national' as const }
          : state.activeScope;
      return {
        electionMode: mode,
        mapLayer,
        mapColorMode,
        activeScope,
      };
    });
  },

  setMapLayer: (mapLayer) =>
    set((state) => {
      if (mapLayer === '973_ilce' && !isArchiveIlceDrilldownEnabled(state.activeArchiveId)) {
        return state;
      }
      if (mapLayer === 'abroad_world' && !isArchiveAbroadUiEnabled(state.activeArchiveId)) {
        return state;
      }
      return { mapLayer };
    }),
  setMapColorMode: (mapColorMode) => set({ mapColorMode }),
  setMapFocusEntityId: (mapFocusEntityId) => set({ mapFocusEntityId }),

  setZoomedProvinceId: (zoomedProvinceId) =>
    set((state) => ({
      zoomedProvinceId:
        zoomedProvinceId && !isArchiveIlceDrilldownEnabled(state.activeArchiveId)
          ? null
          : zoomedProvinceId,
    })),
  setActiveScope: (activeScope) =>
    set((state) => {
      if (activeScope.type === 'ilce' && !isArchiveIlceDrilldownEnabled(state.activeArchiveId)) {
        return state;
      }
      if (
        (activeScope.type === 'abroad' || activeScope.type === 'abroadCountry') &&
        !isArchiveAbroadUiEnabled(state.activeArchiveId)
      ) {
        return state;
      }
      return { activeScope };
    }),

  setMultiSelectMode: (multiSelectMode) => set({ multiSelectMode }),

  toggleCustomSelectionProvince: (ilId) =>
    set((state) => {
      const exists = state.customSelection.provinceIds.includes(ilId);
      if (exists) {
        return {
          customSelection: {
            provinceIds: state.customSelection.provinceIds.filter((id) => id !== ilId),
            districtIds: state.customSelection.districtIds,
            ilceIds: state.customSelection.ilceIds,
          },
        };
      }
      const activeIlceResults =
        state.electionMode === 'presidential'
          ? state.presidentialProjection.round1.ilceResults
          : state.electionMode === 'local'
          ? state.localProjection.ilceResults
          : state.projection.ilceResults;
      const prunedDistrictIds = state.customSelection.districtIds.filter((dId) => {
        const parent = state.projection.districtResults[dId]?.ilId;
        if (parent) return parent !== ilId;
        return dId !== ilId && !dId.startsWith(`${ilId}-`);
      });
      const prunedIlceIds = state.customSelection.ilceIds.filter((id) => {
        const parent = activeIlceResults[id]?.ilId ?? state.projection.ilceResults[id]?.ilId;
        if (parent) return parent !== ilId;
        return !id.startsWith(`${ilId}-`);
      });
      return {
        customSelection: {
          provinceIds: [...state.customSelection.provinceIds, ilId],
          districtIds: prunedDistrictIds,
          ilceIds: prunedIlceIds,
        },
      };
    }),

  toggleCustomSelectionDistrict: (districtId, parentIlId) =>
    set((state) => {
      const resolvedParent = parentIlId || state.projection.districtResults[districtId]?.ilId;
      if (resolvedParent && state.customSelection.provinceIds.includes(resolvedParent)) {
        return state;
      }
      const exists = state.customSelection.districtIds.includes(districtId);
      if (exists) {
        return {
          customSelection: {
            provinceIds: state.customSelection.provinceIds,
            districtIds: state.customSelection.districtIds.filter((id) => id !== districtId),
            ilceIds: state.customSelection.ilceIds,
          },
        };
      }
      const prunedIlceIds = state.customSelection.ilceIds.filter((id) => {
        const dId = state.projection.ilceResults[id]?.districtId;
        return dId !== districtId;
      });
      return {
        customSelection: {
          provinceIds: state.customSelection.provinceIds,
          districtIds: [...state.customSelection.districtIds, districtId],
          ilceIds: prunedIlceIds,
        },
      };
    }),

  toggleCustomSelectionIlce: (ilceId, parentIlId) =>
    set((state) => {
      if (!isArchiveIlceDrilldownEnabled(state.activeArchiveId)) return state;
      const activeIlceResults =
        state.electionMode === 'presidential'
          ? state.presidentialProjection.round1.ilceResults
          : state.electionMode === 'local'
          ? state.localProjection.ilceResults
          : state.projection.ilceResults;
      const resolvedParent =
        parentIlId ||
        activeIlceResults[ilceId]?.ilId ||
        state.projection.ilceResults[ilceId]?.ilId;
      const resolvedDistrict = state.projection.ilceResults[ilceId]?.districtId;
      // Ignore if covered by selected whole province or selected electoral district
      if (resolvedParent && state.customSelection.provinceIds.includes(resolvedParent)) {
        return state;
      }
      if (resolvedDistrict && state.customSelection.districtIds.includes(resolvedDistrict)) {
        return state;
      }
      const exists = state.customSelection.ilceIds.includes(ilceId);
      return {
        customSelection: {
          provinceIds: state.customSelection.provinceIds,
          districtIds: state.customSelection.districtIds,
          ilceIds: exists
            ? state.customSelection.ilceIds.filter((id) => id !== ilceId)
            : [...state.customSelection.ilceIds, ilceId],
        },
      };
    }),

  setCustomSelection: (selection) =>
    set((state) => {
      const provinceIds = Array.from(new Set(selection.provinceIds));
      const provSet = new Set(provinceIds);
      const districtIds = Array.from(new Set(selection.districtIds || [])).filter((dId) => {
        const parent = state.projection.districtResults[dId]?.ilId;
        if (parent) return !provSet.has(parent);
        return !provSet.has(dId) && !Array.from(provSet).some((pid) => dId.startsWith(`${pid}-`));
      });
      const distSet = new Set(districtIds);
      const activeIlceResults =
        state.electionMode === 'presidential'
          ? state.presidentialProjection.round1.ilceResults
          : state.electionMode === 'local'
          ? state.localProjection.ilceResults
          : state.projection.ilceResults;
      const ilceIds = Array.from(new Set(selection.ilceIds)).filter((id) => {
        const parent = activeIlceResults[id]?.ilId ?? state.projection.ilceResults[id]?.ilId;
        const dId = state.projection.ilceResults[id]?.districtId;
        if (parent && provSet.has(parent)) return false;
        if (dId && distSet.has(dId)) return false;
        return !Array.from(provSet).some((pid) => id.startsWith(`${pid}-`));
      });
      return { customSelection: { provinceIds, districtIds, ilceIds } };
    }),

  clearCustomSelection: () =>
    set({
      multiSelectMode: false,
      customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
    }),
  };
}
