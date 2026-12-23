'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SpreadsheetFilterOption {
  value: string;
  label: string;
}

export interface SpreadsheetFilterPage {
  options: SpreadsheetFilterOption[];
  /** Cursor for the next page. null / undefined = no more pages, so no API call is made. */
  nextCursor?: string | null;
}

interface SpreadsheetFilterProps {
  label: string;
  selectedValues: string[];
  options?: SpreadsheetFilterOption[];
  /** cursor === null means "first page" */
  loadOptions?: (query: string, cursor: string | null) => Promise<SpreadsheetFilterPage>;
  onApply: (values: string[]) => void;
  /** Clears every column filter (shown as the "Clear All" button next to Apply) */
  onClearAll?: () => void;
  /** icon = column-header funnel; button = filter-bar control with the same menu */
  trigger?: 'icon' | 'button';
  className?: string;
  placeholder?: string;
  selectionLabel?: (count: number) => string;
}

// Stable reference: a default of `[]` in the destructuring would create a new
// array on every render and re-trigger the option-loading effect.
const EMPTY_OPTIONS: SpreadsheetFilterOption[] = [];

export function SpreadsheetFilter({
  label,
  selectedValues,
  options: staticOptions = EMPTY_OPTIONS,
  loadOptions,
  onApply,
  onClearAll,
  trigger = 'icon',
  className = '',
  placeholder,
  selectionLabel,
}: SpreadsheetFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<SpreadsheetFilterOption[]>([]);
  const [draftValues, setDraftValues] = useState<string[]>([]);
  const [hasExplicitSelection, setHasExplicitSelection] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const anchorRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const nextCursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);

  const updatePosition = useCallback(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;

    const menuWidth = 276;
    const menuHeight = 340;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    const below = rect.bottom + 4;
    const top = below + menuHeight <= window.innerHeight
      ? below
      : Math.max(8, rect.top - menuHeight - 4);
    setPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();
    setDraftValues(selectedValues);
    setHasExplicitSelection(selectedValues.length > 0);

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!anchorRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, selectedValues, updatePosition]);

  // First page (re)load: runs when the menu opens or the search text changes
  useEffect(() => {
    if (!isOpen) return;

    const requestId = ++requestIdRef.current;
    let active = true;
    setError(null);
    setOptions([]);
    nextCursorRef.current = null;
    loadingRef.current = true;
    setIsLoading(true);

    if (!loadOptions) {
      const normalizedQuery = query.trim().toLocaleLowerCase();
      setOptions(
        staticOptions.filter((option) => option.label.toLocaleLowerCase().includes(normalizedQuery))
      );
      loadingRef.current = false;
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    const timer = window.setTimeout(() => {
      loadOptions(query.trim(), null)
        .then((result) => {
          if (!active || requestId !== requestIdRef.current) return;
          setOptions(result.options);
          nextCursorRef.current = result.nextCursor ?? null;
        })
        .catch((loadError: unknown) => {
          if (!active || requestId !== requestIdRef.current) return;
          setError(loadError instanceof Error ? loadError.message : 'Unable to load filter options');
        })
        .finally(() => {
          if (!active || requestId !== requestIdRef.current) return;
          loadingRef.current = false;
          setIsLoading(false);
        });
    }, query.trim() ? 250 : 0);

    return () => {
      active = false;
      requestIdRef.current++;
      window.clearTimeout(timer);
    };
  }, [isOpen, query, staticOptions, loadOptions]);

  // Next page: only calls the API when a next cursor exists.
  const loadNextPage = async () => {
    const cursor = nextCursorRef.current;
    if (!loadOptions || !cursor || loadingRef.current) return;

    // Consume the cursor immediately so repeated scroll events can't fire the same request again.
    nextCursorRef.current = null;
    loadingRef.current = true;
    setIsLoading(true);
    setError(null);
    const requestId = requestIdRef.current;

    try {
      const result = await loadOptions(query.trim(), cursor);
      if (requestId !== requestIdRef.current) return;
      setOptions((current) => {
        const seen = new Set(current.map((option) => option.value));
        return [...current, ...result.options.filter((option) => !seen.has(option.value))];
      });
      nextCursorRef.current = result.nextCursor ?? null;
    } catch (loadError: unknown) {
      if (requestId === requestIdRef.current) {
        nextCursorRef.current = cursor; // allow a retry on the next scroll
        setError(loadError instanceof Error ? loadError.message : 'Unable to load more options');
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setIsLoading(false);
      }
    }
  };

  const allVisibleSelected = options.length > 0 && options.every((option) =>
    !hasExplicitSelection || draftValues.includes(option.value)
  );

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setHasExplicitSelection(true);
      setDraftValues([]);
    } else if (!query.trim()) {
      // Select All with no search text = "no filter" (nothing is sent to the API)
      setHasExplicitSelection(false);
      setDraftValues([]);
    } else {
      setHasExplicitSelection(true);
      setDraftValues((current) => {
        const values = new Set(current);
        options.forEach((option) => values.add(option.value));
        return [...values];
      });
    }
  };

  const toggleOption = (value: string) => {
    const currentlySelected = !hasExplicitSelection || draftValues.includes(value);
    const startingValues = hasExplicitSelection ? draftValues : options.map((option) => option.value);
    setHasExplicitSelection(true);
    setDraftValues(currentlySelected
      ? startingValues.filter((selectedValue) => selectedValue !== value)
      : [...startingValues, value]);
  };

  const handleApply = () => {
    let values = hasExplicitSelection ? draftValues : [];
    // Every option ticked = no filter: send nothing to the API
    if (!loadOptions && staticOptions.length > 0 &&
        staticOptions.every((option) => values.includes(option.value))) {
      values = [];
    }
    onApply(values);
    setIsOpen(false);
  };

  const handleClearAll = () => {
    if (onClearAll) onClearAll();
    else onApply([]);
    setIsOpen(false);
  };

  // Everything unticked would mean "no rows" - block Apply until at least one is ticked
  const applyDisabled = hasExplicitSelection && draftValues.length === 0;

  const activeCount = selectedValues.length;
  const menu = isOpen ? createPortal(
    <div
      ref={menuRef}
      className="rsf fixed z-[2000] flex w-[276px] flex-col rounded-[7px] border border-[var(--b2)] bg-[var(--surface)] p-[10px] shadow-2xl"
      style={{ top: position.top, left: position.left }}
      onMouseDown={(event) => event.stopPropagation()}
      // The menu is portaled but React events still bubble to the header cell (which sorts on click).
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <div className="mb-[7px] px-[2px] text-[11px] font-semibold text-[var(--tx)]">
        Filter {label}
      </div>
      <input
        autoFocus
        type="search"
        value={query}
        onChange={(event) => {
          setOptions([]);
          setQuery(event.target.value);
        }}
        placeholder="Search"
        className="mb-[7px] h-[30px] rounded-[5px] border border-[var(--b2)] bg-[var(--bg)] px-[8px] text-[11px] text-[var(--tx)] outline-none focus:border-blue-500"
      />
      <div
        className="max-h-[230px] overflow-y-auto custom-scrollbar"
        onScroll={(event) => {
          const element = event.currentTarget;
          const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 32;
          // Skip entirely when there is no next cursor or a request is already running
          if (nearBottom && nextCursorRef.current && !loadingRef.current) {
            void loadNextPage();
          }
        }}
      >
        <label className="flex cursor-pointer items-center gap-[8px] border-b border-[var(--b)] px-[3px] py-[6px] text-[11px] text-[var(--tx)]">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleSelectAll}
            className="accent-blue-500"
          />
          Select All
        </label>
        {options.map((option) => {
          const checked = !hasExplicitSelection || draftValues.includes(option.value);
          return (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-[8px] px-[3px] py-[6px] text-[11px] text-[var(--tx)] hover:bg-[var(--s2)]"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleOption(option.value)}
                className="accent-blue-500"
              />
              <span className="truncate">{option.label}</span>
            </label>
          );
        })}
        {isLoading && (
          <div className="px-[4px] py-[7px] text-[10px] text-[var(--tx-muted)]">
            {options.length ? 'Loading more...' : 'Loading options...'}
          </div>
        )}
        {!isLoading && !error && options.length === 0 && (
          <div className="px-[4px] py-[8px] text-[10px] text-[var(--tx-muted)]">No options found</div>
        )}
        {error && (
          <div className="px-[4px] py-[8px] text-[10px] text-red-400" role="alert">{error}</div>
        )}
      </div>
      <div className="mt-[9px] flex gap-[7px]">
        <button
          type="button"
          onClick={handleClearAll}
          className="h-[29px] flex-1 rounded-[4px] border border-[var(--b2)] px-[12px] text-[11px] font-semibold text-[var(--tx)] hover:bg-[var(--s2)]"
        >
          Clear All
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={applyDisabled}
          className="h-[29px] flex-1 rounded-[4px] bg-blue-600 px-[12px] text-[11px] font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply
        </button>
      </div>
    </div>,
    document.body
  ) : null;

  const buttonLabel = activeCount
    ? (selectionLabel?.(activeCount) ?? `${activeCount} selected`)
    : (placeholder ?? `All ${label}s`);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={`Filter ${label}`}
        aria-expanded={isOpen}
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((open) => !open);
        }}
        className={trigger === 'button'
          ? `rsf h-[26px] ${className || 'w-full'} px-[8px] rounded-[5px] border bg-[var(--surface)] font-sans text-[10px] cursor-pointer outline-none flex items-center justify-between gap-[8px] hover:border-blue-500/50 transition-all select-none focus:border-blue-500 ${
            activeCount || isOpen
              ? 'border-blue-500/60 text-blue-400'
              : 'border-[var(--b2)] text-[var(--tx)]'
          }`
          : `rsf ml-[3px] inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] text-[11px] ${
            activeCount || isOpen
              ? 'bg-blue-500/15 text-blue-400'
              : 'text-[var(--dim)] hover:bg-[var(--s2)] hover:text-[var(--tx)]'
          }`}
      >
        {trigger === 'button' ? (
          <>
            <span className="truncate">{buttonLabel}</span>
            <svg
              viewBox="0 0 24 24"
              className={`w-[11px] h-[11px] shrink-0 opacity-60 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </>
        ) : (
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M2 3.25h8L7 6.75v2L5 9.75v-3L2 3.25Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {menu}
    </>
  );
}
