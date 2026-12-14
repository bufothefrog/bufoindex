import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldMessages, fieldMessageIds } from '@/components/ui/FieldMessages';
import type { InputSize } from '@/components/ui/inputs/BaseInput';

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectInputProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  placeholder?: string;
  required?: boolean;
  help?: string;
  error?: string;
  disabled?: boolean;
  /**
   * Accessible name for the select when no visible label text is rendered
   * (e.g. label="" in a composite row that draws its own label).
   */
  ariaLabel?: string;
  /**
   * The input primitives' sizes: md (default) is a 40px select, sm 32px, lg
   * 48px with text-base, xl the intake wizard's size (56px, text-lg, a
   * text-base label).
   */
  size?: SelectInputSize;
  /** Classes for the select itself, merged last (a page's own field look). */
  selectClassName?: string;
}

export type SelectInputSize = InputSize;

const SELECT_SIZE: Record<SelectInputSize, string> = {
  sm: 'h-8 text-sm',
  md: 'h-10 text-sm',
  lg: 'h-12 text-base',
  xl: 'h-14 text-lg',
};

export function SelectInput({
  name,
  label,
  value,
  onChange,
  options,
  className,
  placeholder,
  required = false,
  help,
  error,
  disabled = false,
  ariaLabel,
  size = 'md',
  selectClassName,
}: SelectInputProps) {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value);
  };
  const { describedBy } = fieldMessageIds(name, help, error);
  const showsPlaceholder = Boolean(placeholder) && value === '';

  return (
    <div className={cn("space-y-2", className)}>
      <label
        htmlFor={name}
        className={cn(
          // Size first: tailwind-merge drops leading-none when a text-* class follows it.
          size === 'xl' ? "text-base" : "text-sm",
          "font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
        )}
      >
        {label}
        {required && <span className="text-negative ml-1">*</span>}
      </label>
      
      <div className="relative">
        <select
          id={name}
          name={name}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          aria-invalid={!!error}
          className={cn(
            "flex w-full rounded-md border border-input bg-background px-3 py-2 ring-offset-background",
            SELECT_SIZE[size],
            "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "hover:border-ring/50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
            "appearance-none pr-10", // Remove default arrow, add padding for custom arrow
            // Nothing chosen: the placeholder shows muted, like an input's placeholder.
            showsPlaceholder && "text-muted-foreground",
            error && "border-destructive focus-visible:ring-destructive",
            selectClassName
          )}
        >
          {placeholder && (
            <option value="" disabled hidden>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className="text-foreground"
            >
              {option.label}
            </option>
          ))}
        </select>
        
        {/* Custom dropdown arrow */}
        <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>
      
      {/* A plain error line (no glyph), as these selects have always shown it. */}
      <FieldMessages id={name} help={help} error={error} glyph={false} />
    </div>
  );
}