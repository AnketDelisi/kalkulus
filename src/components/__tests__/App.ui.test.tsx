// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { useBatchedSlider } from '../../hooks/useBatchedSlider';
import { useElectionStore } from '../../store/useElectionStore';
import { clearAutoSaveDraft } from '../../utils/scenarioPersistence';

beforeAll(async () => {
  // Stub browser APIs not implemented in jsdom
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('offline in jsdom test')))
  );

  await useElectionStore.getState().initBaselines();
});

afterEach(() => {
  cleanup();
  clearAutoSaveDraft();
  useElectionStore.getState().clearCustomSelection();
  useElectionStore.setState({ electionMode: 'parliamentary', lang: 'tr' });
});

describe('Kalkülüs UI Integration & Batched Slider Suite', () => {
  it('mounts Studio with HeaderBar, InputEditorPanel, and ParliamentHemicycle once baselines are ready', async () => {
    render(<App />);

    expect(await screen.findByText(/TBMM 600 milletvekili dağılımı/i)).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Kurallar ve ittifaklar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Senaryo kaydet \/ yükle/i })).toBeInTheDocument();
  });

  it('switches cleanly between Parliamentary, Presidential, and Local modes', async () => {
    render(<App />);
    await screen.findByText(/TBMM 600 milletvekili dağılımı/i);

    const modeTabs = within(screen.getByRole('tablist', { name: /Seçim türü/i }));
    fireEvent.click(modeTabs.getByRole('button', { name: /Cumhurbaşkanı/i }));
    await waitFor(() => {
      expect(useElectionStore.getState().electionMode).toBe('presidential');
    });

    fireEvent.click(modeTabs.getByRole('button', { name: /Yerel/i }));
    await waitFor(() => {
      expect(useElectionStore.getState().electionMode).toBe('local');
    });

    fireEvent.click(modeTabs.getByRole('button', { name: /Genel/i }));
    await waitFor(() => {
      expect(useElectionStore.getState().electionMode).toBe('parliamentary');
    });
  });

  it('opens ScenarioModal and AllianceAndRulesModal and closes both with Escape', async () => {
    render(<App />);
    await screen.findByText(/TBMM 600 milletvekili dağılımı/i);

    fireEvent.click(screen.getByRole('button', { name: /Senaryo kaydet \/ yükle/i }));
    expect(await screen.findByRole('heading', { name: /Senaryo kaydet \/ yükle/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Senaryo kaydet \/ yükle/i })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Kurallar ve ittifaklar/i }));
    expect(
      await screen.findByRole('heading', { name: /Kurallar ve ittifaklar/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Kurallar ve ittifaklar/i })).not.toBeInTheDocument();
    });
  });

  it('updates NationalResultsTable when Manisa + Denizli are multi-selected', async () => {
    render(<App />);
    await screen.findByText(/TBMM 600 milletvekili dağılımı/i);

    act(() => {
      useElectionStore
        .getState()
        .setCustomSelection({ provinceIds: ['45', '20'], districtIds: [], ilceIds: [] });
    });

    expect(await screen.findByText(/Manisa \+ Denizli/)).toBeInTheDocument();
  });

  it('throttles drag updates in useBatchedSlider with rAF and flushes immediately on release', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    const origRaf = globalThis.requestAnimationFrame;
    const origCaf = globalThis.cancelAnimationFrame;

    globalThis.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    globalThis.cancelAnimationFrame = vi.fn();

    try {
      const onCommit = vi.fn();
      const { result } = renderHook(({ val }) => useBatchedSlider(val, onCommit), {
        initialProps: { val: 25 },
      });

      act(() => {
        result.current.onPointerDown();
        result.current.onChange(30);
        result.current.onChange(35);
        result.current.onChange(40);
      });

      // Local draft updates immediately, external commit is coalesced into a single rAF
      expect(result.current.value).toBe(40);
      expect(onCommit).not.toHaveBeenCalled();
      expect(rafCallbacks.length).toBe(1);

      act(() => {
        rafCallbacks[0](16);
      });
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit).toHaveBeenCalledWith(40);

      // Pending update flushes synchronously on pointer release
      act(() => {
        result.current.onChange(42);
        result.current.onPointerUp();
      });
      expect(onCommit).toHaveBeenCalledTimes(2);
      expect(onCommit).toHaveBeenLastCalledWith(42);
    } finally {
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCaf;
    }
  });
});
