import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import ReactDOM from "react-dom";
import "./TableMultiSelectFilter.css";

/**
 * Compact, lightweight multi-select dropdown filter designed specifically for table header cells (<th>).
 * Uses React Portal to mount into document.body so that table container overflow (overflow: auto / scroll)
 * or small row counts never clip or trim the dropdown popover.
 * 
 * Props:
 * - options: Array of { label: string, value: any } or Array of strings
 * - selected: Array of selected values
 * - onChange: (newSelected: Array) => void
 * - placeholder: Default label when nothing is selected (default: "All")
 * - searchPlaceholder: Placeholder for search input (default: "Search...")
 * - align: 'left' | 'right' (default: 'left')
 * - minWidth: CSS minWidth string for trigger (default: '80px')
 * - maxWidth: CSS maxWidth string for trigger (optional)
 */
export default function TableMultiSelectFilter({
  options = [],
  selected = [],
  onChange,
  placeholder = "All",
  searchPlaceholder = "Search...",
  align = "left",
  minWidth = "80px",
  maxWidth,
  className = ""
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [coords, setCoords] = useState(null);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);

  // Normalize options to { label, value }
  const normalizedOptions = useMemo(() => {
    return options.map(opt => {
      if (opt !== null && typeof opt === "object" && "value" in opt) {
        return { label: String(opt.label ?? opt.value), value: opt.value };
      }
      return { label: String(opt), value: opt };
    });
  }, [options]);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const dropdownWidth = 200;
    const dropdownHeight = 250;
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceBelow = viewportHeight - rect.bottom;
    const flipUp = spaceBelow < dropdownHeight && rect.top > spaceBelow;

    let left = align === "right" ? rect.right - dropdownWidth : rect.left;
    if (left + dropdownWidth > viewportWidth - 8) {
      left = viewportWidth - dropdownWidth - 8;
    }
    if (left < 8) {
      left = 8;
    }

    const top = flipUp ? (rect.top - 4) : (rect.bottom + 4);

    setCoords({
      top,
      left,
      flipUp,
      triggerWidth: rect.width
    });
  }, [align]);

  const toggleOpen = () => {
    if (!isOpen) {
      updateCoords();
      setIsOpen(true);
    } else {
      setIsOpen(false);
      setSearch("");
    }
  };

  // Keep dropdown aligned if table or window scrolls/resizes
  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = (e) => {
      // If scrolling inside the dropdown list itself, do not reposition or close
      if (dropdownRef.current && dropdownRef.current.contains(e.target)) {
        return;
      }
      updateCoords();
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, updateCoords]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        (triggerRef.current && triggerRef.current.contains(e.target)) ||
        (dropdownRef.current && dropdownRef.current.contains(e.target))
      ) {
        return;
      }
      setIsOpen(false);
      setSearch("");
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside, true);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside, true);
    };
  }, [isOpen]);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return normalizedOptions;
    const q = search.toLowerCase().trim();
    return normalizedOptions.filter(opt =>
      opt.label.toLowerCase().includes(q) || String(opt.value).toLowerCase().includes(q)
    );
  }, [normalizedOptions, search]);

  const safeSelected = Array.isArray(selected) ? selected : (selected ? [selected] : []);

  const toggleOption = (val) => {
    if (safeSelected.includes(val)) {
      onChange(safeSelected.filter(v => v !== val));
    } else {
      onChange([...safeSelected, val]);
    }
  };

  const handleSelectAll = () => {
    if (filteredOptions.length === 0) return;
    const allFilteredVals = filteredOptions.map(o => o.value);
    const areAllSelected = allFilteredVals.every(v => safeSelected.includes(v));
    if (areAllSelected) {
      onChange(safeSelected.filter(v => !allFilteredVals.includes(v)));
    } else {
      const newSel = Array.from(new Set([...safeSelected, ...allFilteredVals]));
      onChange(newSel);
    }
  };

  const handleClear = (e) => {
    e?.stopPropagation?.();
    onChange([]);
  };

  // Label to show on the trigger button
  const triggerLabel = useMemo(() => {
    if (safeSelected.length === 0) return placeholder;
    if (safeSelected.length === 1) {
      const match = normalizedOptions.find(o => o.value === safeSelected[0]);
      return match ? match.label : String(safeSelected[0]);
    }
    return `${safeSelected.length} Selected`;
  }, [safeSelected, placeholder, normalizedOptions]);

  const isAllFilteredSelected =
    filteredOptions.length > 0 && filteredOptions.every(o => safeSelected.includes(o.value));

  const dropdownContent = isOpen && coords ? (
    <div
      ref={dropdownRef}
      className={`tms-dropdown ${align === "right" ? "align-right" : "align-left"}`}
      style={{
        position: "fixed",
        ...(coords.flipUp
          ? { bottom: `${window.innerHeight - coords.top}px` }
          : { top: `${coords.top}px` }),
        left: `${coords.left}px`,
        minWidth: `${Math.max(160, coords.triggerWidth || 160)}px`,
        maxWidth: "280px",
        zIndex: 99999
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {normalizedOptions.length > 4 && (
        <div className="tms-search-wrap">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="tms-search-input"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          {search && (
            <span className="tms-search-clear" onClick={() => setSearch("")}>&times;</span>
          )}
        </div>
      )}

      <div className="tms-actions">
        <button
          type="button"
          className="tms-action-btn"
          onClick={handleSelectAll}
        >
          {isAllFilteredSelected ? "Deselect All" : "Select All"}
        </button>
        {safeSelected.length > 0 && (
          <button
            type="button"
            className="tms-action-btn danger"
            onClick={handleClear}
          >
            Clear ({safeSelected.length})
          </button>
        )}
      </div>

      <div className="tms-list">
        {filteredOptions.length === 0 ? (
          <div className="tms-empty">No options found</div>
        ) : (
          filteredOptions.map((opt) => {
            const isChecked = safeSelected.includes(opt.value);
            return (
              <label
                key={String(opt.value)}
                className={`tms-item ${isChecked ? "selected" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleOption(opt.value);
                }}
              >
                <input
                  type="checkbox"
                  className="tms-checkbox"
                  checked={isChecked}
                  onChange={() => {}} // handled by label onClick
                />
                <span className="tms-item-label" title={opt.label}>
                  {opt.label}
                </span>
              </label>
            );
          })
        )}
      </div>
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className={`tms-container ${className}`}
      style={{ minWidth, ...(maxWidth ? { maxWidth } : {}) }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`tms-trigger ${safeSelected.length > 0 ? "active" : ""}`}
        onClick={toggleOpen}
        title={
          safeSelected.length > 0
            ? safeSelected
                .map(v => normalizedOptions.find(o => o.value === v)?.label || v)
                .join(", ")
            : placeholder
        }
      >
        <span className="tms-trigger-text">{triggerLabel}</span>
        <div className="tms-trigger-icons">
          {safeSelected.length > 0 && (
            <span
              className="tms-clear-btn"
              onClick={handleClear}
              title="Clear selection"
            >
              &times;
            </span>
          )}
          <svg
            className={`tms-chevron ${isOpen ? "open" : ""}`}
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      {dropdownContent && ReactDOM.createPortal(dropdownContent, document.body)}
    </div>
  );
}
