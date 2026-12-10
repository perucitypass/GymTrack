import React, { useState, useEffect } from 'react';

interface DecimalWeightInputProps {
  value: number;
  onChange: (val: number) => void;
  /** @deprecated Steppers removed per user preference for direct weight entry */
  onAdjust?: (delta: number) => void;
  /** @deprecated Steppers removed per user preference for direct weight entry */
  showSteppers?: boolean;
  min?: number;
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export const DecimalWeightInput: React.FC<DecimalWeightInputProps> = ({
  value,
  onChange,
  min = 0,
  placeholder = '0',
  className = '',
  size = 'md',
}) => {
  const [localText, setLocalText] = useState<string>(value === 0 ? '' : value.toString());

  // Keep in sync with external value updates (e.g. from template loading or external reset)
  useEffect(() => {
    const currentNum = parseFloat(localText.replace(',', '.'));
    if (isNaN(currentNum) ? value !== 0 : currentNum !== value) {
      setLocalText(value === 0 ? '' : value.toString());
    }
  }, [value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(',', '.');
    // Allow empty, digits, and a single decimal point (e.g. "12", "12.", "12.5")
    if (/^[0-9]*\.?[0-9]*$/.test(raw)) {
      setLocalText(raw);
      if (raw === '' || raw === '.') {
        onChange(0);
      } else {
        const parsed = parseFloat(raw);
        if (!isNaN(parsed)) {
          const rounded = Math.round(parsed * 10) / 10;
          onChange(Math.max(min, rounded));
        }
      }
    }
  };

  const handleBlur = () => {
    const raw = localText.replace(',', '.');
    const parsed = parseFloat(raw);
    if (isNaN(parsed) || parsed < min) {
      setLocalText(min > 0 ? min.toString() : '');
      onChange(min);
    } else {
      const rounded = Math.round(parsed * 10) / 10;
      setLocalText(rounded === 0 && min === 0 ? '' : rounded.toString());
      onChange(rounded);
    }
  };

  const defaultClass =
    size === 'sm'
      ? 'w-full min-w-[56px] px-2 py-2 bg-slate-950/90 border border-slate-700 rounded-lg text-center font-mono-nums text-base sm:text-xs font-semibold text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition-colors'
      : 'w-20 sm:w-24 px-2.5 py-2 bg-slate-950/90 border border-slate-700 rounded-xl text-center font-mono-nums text-base sm:text-sm font-semibold text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition-colors';

  return (
    <input
      type="text"
      inputMode="decimal"
      value={localText}
      placeholder={placeholder}
      onChange={handleInputChange}
      onBlur={handleBlur}
      onFocus={(e) => e.currentTarget.select()}
      aria-label="Peso en kilogramos"
      className={className || defaultClass}
    />
  );
};
