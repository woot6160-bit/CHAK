import React, { useState, useEffect, useRef } from 'react';

interface ScoreInputProps {
  value: number | undefined;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  blankWhenZero?: boolean;
  commitOnBlur?: boolean;
  emptyValue?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
  id?: string;
  'aria-label'?: string;
}

/**
 * Clean numeric score input that never gets stuck on leading "0" or snaps back
 * to "0" while the user clears the field to type a new value.
 */
export const ScoreInput: React.FC<ScoreInputProps> = ({
  value,
  onChange,
  onCommit,
  min = 0,
  max,
  allowDecimal = true,
  blankWhenZero = true,
  commitOnBlur = false,
  emptyValue = 0,
  placeholder = '-',
  disabled = false,
  className = '',
  title,
  id,
  'aria-label': ariaLabel,
}) => {
  const formatDisplay = (val: number | undefined): string => {
    if (val === undefined || val === null || Number.isNaN(val)) return '';
    if (blankWhenZero && val === 0) return '';
    return String(val);
  };

  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatDisplay(value));
  const lastCommittedRef = useRef<number | undefined>(value);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatDisplay(value));
      lastCommittedRef.current = value;
    }
  }, [value, isFocused, blankWhenZero]);

  const clampFinal = (num: number): number => {
    let result = num;
    if (min !== undefined && result < min) result = min;
    if (max !== undefined && result > max) result = max;
    return result;
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    if (blankWhenZero && (value === 0 || value === undefined)) {
      setDraft('');
    } else {
      const current = formatDisplay(value);
      setDraft(current);
      // Select existing digits so typing immediately replaces without needing Backspace
      requestAnimationFrame(() => {
        e.target.select();
      });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;

    // Convert Thai numerals if accidentally typed
    const thaiDigits = '๐๑๒๓๔๕๖๗๘๙';
    raw = raw.replace(/[๐-๙]/g, (d) => String(thaiDigits.indexOf(d)));

    // Keep only digits and optionally one decimal point
    if (allowDecimal) {
      raw = raw.replace(/[^0-9.]/g, '');
      const dotIdx = raw.indexOf('.');
      if (dotIdx !== -1) {
        raw = raw.slice(0, dotIdx + 1) + raw.slice(dotIdx + 1).replace(/\./g, '');
      }
    } else {
      raw = raw.replace(/[^0-9]/g, '');
    }

    // Strip leading zeros before non-decimal digits (e.g. "08" -> "8", "00" -> "0", keep "0.")
    if (raw.length > 1 && raw.startsWith('0') && !raw.startsWith('0.')) {
      raw = raw.replace(/^0+/, '') || '0';
    }

    if (raw === '') {
      setDraft('');
      if (!commitOnBlur) {
        lastCommittedRef.current = emptyValue;
        onChange(emptyValue);
      }
      return;
    }

    if (raw === '.') {
      setDraft('0.');
      return;
    }

    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) {
      setDraft('');
      return;
    }

    if (max !== undefined && parsed > max) {
      const clampedStr = String(max);
      setDraft(clampedStr);
      if (!commitOnBlur) {
        lastCommittedRef.current = max;
        onChange(max);
      }
      return;
    }

    setDraft(raw);
    if (!commitOnBlur && !raw.endsWith('.')) {
      lastCommittedRef.current = parsed;
      onChange(parsed);
    }
  };

  const commitValue = () => {
    const trimmed = draft.trim();
    let finalNum: number;
    if (trimmed === '' || trimmed === '.') {
      finalNum = clampFinal(emptyValue);
    } else {
      const parsed = parseFloat(trimmed);
      finalNum = Number.isNaN(parsed) ? clampFinal(emptyValue) : clampFinal(parsed);
    }

    setDraft(formatDisplay(finalNum));

    if (commitOnBlur) {
      if (finalNum !== value) {
        onChange(finalNum);
      }
    } else if (finalNum !== lastCommittedRef.current) {
      onChange(finalNum);
    }

    lastCommittedRef.current = finalNum;
    if (onCommit) {
      onCommit(finalNum);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    commitValue();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraft(formatDisplay(value));
      setIsFocused(false);
      e.currentTarget.blur();
    }
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={draft}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      autoComplete="off"
      className={`tabular-nums ${className}`}
    />
  );
};
