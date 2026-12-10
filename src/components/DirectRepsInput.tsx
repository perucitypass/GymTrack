import React, { useState, useEffect } from 'react';

interface DirectRepsInputProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
}

export const DirectRepsInput: React.FC<DirectRepsInputProps> = ({
  value,
  onChange,
  min = 1,
  max = 999,
  placeholder = '0',
  className = '',
}) => {
  const [localText, setLocalText] = useState<string>(value.toString());

  useEffect(() => {
    const currentNum = parseInt(localText, 10);
    if (isNaN(currentNum) ? value !== 0 : currentNum !== value) {
      setLocalText(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setLocalText(raw);
    if (raw === '') {
      onChange(0);
    } else {
      const parsed = Math.min(max, parseInt(raw, 10));
      if (!isNaN(parsed)) {
        onChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    const parsed = parseInt(localText, 10);
    if (isNaN(parsed) || parsed < min) {
      setLocalText(min.toString());
      onChange(min);
    } else {
      const clamped = Math.min(max, parsed);
      setLocalText(clamped.toString());
      onChange(clamped);
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      value={localText}
      placeholder={placeholder}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={(e) => e.currentTarget.select()}
      aria-label="Repeticiones"
      className={
        className ||
        'w-full max-w-[84px] px-2 py-2 bg-slate-950/90 border border-slate-700 rounded-xl text-center font-mono-nums text-base sm:text-sm font-semibold text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition-colors'
      }
    />
  );
};
