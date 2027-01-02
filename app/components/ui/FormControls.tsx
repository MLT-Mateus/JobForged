"use client";
import {formatInput,inputFormatRules,inferInputFormat,type InputFormat} from './input-format';
import {ActionButton} from './AdminPrimitives';
import {fileMatchesAccept} from '@/shared/image-upload';

/* eslint-disable @next/next/no-img-element */

import {
  Bold,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck2,
  FileImage,
  FileText,
  Files,
  ImagePlus,
  Images,
  Italic,
  Info,
  Underline,
  Link2,
  List,
  Plus,
  UploadCloud,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import {fieldPlaceholder} from "./field-copy";
import {useFieldError} from "./FieldFeedback";
import {popoverPosition} from "@/shared/popover-position.mjs";
import {FocusPopover} from "./Widgets";
import {sanitizeRichText,renderRichText,richTextSource} from "./rich-content";
import { useStatusSoundForMessage } from "./status-sound";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
};

function RequiredMarker(){return <span className="jf-field-required" aria-hidden="true" title="Obrigatório">*</span>}

type FieldBaseProps = {
  label: string;
  helpText?: string;
  error?: string;
  requiredLabel?: string;
  icon?: LucideIcon;
  className?: string;
};

type TextFieldProps = FieldBaseProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
    format?: InputFormat;
    labelAdornment?: ReactNode;
    startAdornment?: ReactNode;
    endAdornment?: ReactNode;
  };

export function TextField({
  label,
  helpText,
  error: suppliedError,
  requiredLabel,
  icon: Icon,
  format: explicitFormat,
  labelAdornment,
  startAdornment,
  endAdornment,
  className = "",
  id,
  type = "text",
  ...inputProps
}: TextFieldProps) {
  const format=explicitFormat??inferInputFormat(label,type);
  const contextualError=useFieldError(inputProps.name);
  const error=suppliedError??contextualError;
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const isPassword = type === "password";
  const isSearch = type === "search";
  const [passwordVisible, setPasswordVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function clearSearch() {
    const input = inputRef.current;
    if (!input) return;
    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    valueSetter?.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  return (
    <div className={`jf-field ${error ? "is-error" : ""} ${className}`}>
      <label className="jf-field__label" htmlFor={inputId}>
        <b>{label}{(inputProps.required||requiredLabel)&&<> <RequiredMarker/></>}</b>
        {labelAdornment}
      </label>
      <div className="jf-control">
        {startAdornment}
        {Icon && <Icon size={17} aria-hidden="true" />}
        <input
          {...inputProps}
          {...(format?inputFormatRules[format]:{})}
          maxLength={format?inputFormatRules[format].maxLength:inputProps.maxLength??(type==='email'?254:type==='url'?2048:undefined)}
          inputMode={inputProps.inputMode??(format==='phone'?'tel':format==='cnpj-alpha'?'text':format?'numeric':type==='email'?'email':type==='url'?'url':undefined)}
          value={format&&inputProps.value!==undefined?formatInput(String(inputProps.value),format):inputProps.value}
          defaultValue={format&&inputProps.defaultValue!==undefined?formatInput(String(inputProps.defaultValue),format):inputProps.defaultValue}
          onChange={event=>{if(format)event.target.value=formatInput(event.target.value,format);inputProps.onChange?.(event)}}
          placeholder={fieldPlaceholder({label,type,placeholder:inputProps.placeholder,disabled:inputProps.disabled,readOnly:inputProps.readOnly})}
          ref={inputRef}
          id={inputId}
          type={isPassword && passwordVisible ? "text" : type}
          aria-required={inputProps['aria-required']??Boolean(inputProps.required||requiredLabel)}
          aria-invalid={Boolean(error)}
          aria-describedby={helpText || error ? messageId : undefined}
        />
        {isSearch && (
          <button type="button" className="jf-search-clear" aria-label="Limpar busca" disabled={inputProps.disabled||inputProps.readOnly} onClick={clearSearch}>
            <X size={17} aria-hidden="true" />
          </button>
        )}
        {endAdornment}
        {isPassword && (
          <button
            type="button"
            className="jf-password-toggle"
            aria-label={passwordVisible ? "Ocultar senha" : "Mostrar senha"}
            aria-controls={inputId}
            aria-pressed={passwordVisible}
            disabled={inputProps.disabled}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        )}
      </div>
      {(error || helpText) && <small id={messageId}>{error ?? helpText}</small>}
    </div>
  );
}

type TextAreaFieldProps = FieldBaseProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

/** Shared multiline field. Label, validation state and focus styling come from the same field tokens as TextField. */
export function TextAreaField({
  label,
  helpText,
  error,
  requiredLabel,
  className = "",
  id,
  ...textareaProps
}: TextAreaFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;

  return (
    <div className={`jf-field ${error ? "is-error" : ""} ${className}`}>
      <label className="jf-field__label" htmlFor={inputId}>
        <b>{label}{(textareaProps.required||requiredLabel)&&<> <RequiredMarker/></>}</b>
      </label>
      <span className="jf-control">
        <textarea
          {...textareaProps}
          aria-required={textareaProps['aria-required']??Boolean(textareaProps.required||requiredLabel)}
          placeholder={fieldPlaceholder({label,placeholder:textareaProps.placeholder,multiline:true,disabled:textareaProps.disabled,readOnly:textareaProps.readOnly})}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={helpText || error ? messageId : undefined}
        />
      </span>
      {(error || helpText) && <small id={messageId}>{error ?? helpText}</small>}
    </div>
  );
}

type FieldControlProps = FieldBaseProps & {
  children: ReactNode;
};

/** Shared shell for native select or other controls that need their own behavior but the product's field tokens. */
export function FieldControl({
  label,
  helpText,
  error,
  requiredLabel,
  className = "",
  children,
}: FieldControlProps) {
  return (
    <label className={`jf-field jf-field--native ${error ? "is-error" : ""} ${className}`}>
      <span className="jf-field__label">
        <b>{label}{requiredLabel&&<> <RequiredMarker/></>}</b>
      </span>
      <span className="jf-control">{children}</span>
      {(error || helpText) && <small className="jf-field__message">{error ?? helpText}</small>}
    </label>
  );
}

function useFloatingMenu(open: boolean, onClose: () => void) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    const anchor = root?.querySelector<HTMLElement>(".jf-floating-field");
    const panel = anchor?.querySelector<HTMLElement>(":scope > :is(.jf-select__menu,.jf-multiselect__menu,.jf-calendar)");
    const view = panel?.ownerDocument.defaultView;
    if (!anchor || !panel || !view) return;
    const place = () => {
      const vp = view.visualViewport;
      const bounds = anchor.getBoundingClientRect();
      const placement = popoverPosition(bounds, panel.scrollHeight + 2, {
        width: vp?.width ?? view.innerWidth,
        height: vp?.height ?? view.innerHeight,
        left: vp?.offsetLeft ?? 0,
        top: vp?.offsetTop ?? 0,
      });
      if (panel.classList.contains("jf-calendar")) {
        // A calendar needs room for seven days even when its field is narrow.
        panel.style.width = `${placement.width}px`;
        panel.style.minWidth = "0";
        panel.style.left = `${placement.left - bounds.left}px`;
        panel.style.right = "auto";
      }
      panel.dataset.side = placement.side;
      panel.style.maxHeight = `${placement.maxHeight}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(panel);
    const mutations = new MutationObserver(place);
    mutations.observe(panel, {childList:true, subtree:true});
    view.addEventListener("resize", place);
    view.addEventListener("scroll", place, true);
    view.visualViewport?.addEventListener("resize", place);
    view.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      view.removeEventListener("resize", place);
      view.removeEventListener("scroll", place, true);
      view.visualViewport?.removeEventListener("resize", place);
      view.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const root=rootRef.current;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onClose();
    };
    const closeWithEscape=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||event.defaultPrevented)return;
      event.preventDefault();event.stopPropagation();onClose();
      root?.querySelector<HTMLButtonElement>('.jf-floating-field button.jf-control')?.focus({preventScroll:true});
    };
    document.addEventListener("pointerdown", closeOutside);
    root?.addEventListener('keydown',closeWithEscape);
    return () => {document.removeEventListener("pointerdown", closeOutside);root?.removeEventListener('keydown',closeWithEscape)};
  }, [onClose, open]);

  return rootRef;
}

type DateFieldProps = FieldBaseProps & {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  onValueChange?: (value: string) => void;
};

export type DateRangeValue = {
  start: string;
  end: string;
};

type DateRangeFieldProps = FieldBaseProps & {
  id?: string;
  startName?: string;
  endName?: string;
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  min?: string;
  max?: string;
  disabled?: boolean;
  onValueChange?: (value: DateRangeValue) => void;
};

const weekDays = ["D", "S", "T", "Q", "Q", "S", "S"];
const calendarMonths = Array.from({ length: 12 }, (_, month) => {
  const label = new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(2026, month, 1)).replace(".", "");
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
});
type CalendarView = "days" | "months" | "years";

function dateFromIso(value?: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function dateToIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value?: string) {
  const date = dateFromIso(value);
  return date ? new Intl.DateTimeFormat("pt-BR").format(date) : "Selecione a data...";
}

function formatDateRange(value: DateRangeValue) {
  if (!value.start) return "Selecione o período...";
  if (!value.end) return `${formatDate(value.start)} — selecione o fim...`;
  return `${formatDate(value.start)} — ${formatDate(value.end)}`;
}

type CalendarPanelProps = {
  id: string;
  label: string;
  initialDate: Date;
  min?: string;
  max?: string;
  selectedStart: string;
  selectedEnd?: string;
  range?: boolean;
  onSelectDate: (value: string) => void;
  onEscape: () => void;
};

function CalendarPanel({
  id,
  label,
  initialDate,
  min,
  max,
  selectedStart,
  selectedEnd = "",
  range = false,
  onSelectDate,
  onEscape,
}: CalendarPanelProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1));
  const [calendarView, setCalendarView] = useState<CalendarView>("days");
  const [hoveredRangeEnd, setHoveredRangeEnd] = useState("");
  const firstDayOffset = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const rawMonthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(visibleMonth);
  const monthLabel = `${rawMonthLabel.charAt(0).toUpperCase()}${rawMonthLabel.slice(1)}`;
  const visibleYear = visibleMonth.getFullYear();
  const minDate = dateFromIso(min);
  const maxDate = dateFromIso(max);
  const minYear = minDate?.getFullYear();
  const maxYear = maxDate?.getFullYear();
  const usesCompactYearRange = minYear !== undefined && maxYear !== undefined && maxYear - minYear < 12;
  const yearGridStart = usesCompactYearRange ? (minYear ?? visibleYear - 5) : visibleYear - 5;
  const yearGridEnd = usesCompactYearRange ? (maxYear ?? yearGridStart + 11) : yearGridStart + 11;
  const visibleYears = Array.from({ length: yearGridEnd - yearGridStart + 1 }, (_, index) => yearGridStart + index);
  const todayIso = dateToIso(new Date());

  function monthIsAvailable(year: number, month: number) {
    const monthStart = dateToIso(new Date(year, month, 1));
    const monthEnd = dateToIso(new Date(year, month + 1, 0));
    return !((min && monthEnd < min) || (max && monthStart > max));
  }

  function yearIsAvailable(year: number) {
    return calendarMonths.some((_, month) => monthIsAvailable(year, month));
  }

  function stepIsAvailable(direction: -1 | 1) {
    if (calendarView === "days") {
      const target = new Date(visibleYear, visibleMonth.getMonth() + direction, 1);
      return monthIsAvailable(target.getFullYear(), target.getMonth());
    }
    if (calendarView === "months") return yearIsAvailable(visibleYear + direction);
    if (usesCompactYearRange) return false;
    const targetStart = yearGridStart + direction * 12;
    const targetEnd = targetStart + 11;
    return (!minDate || targetEnd >= minDate.getFullYear()) && (!maxDate || targetStart <= maxDate.getFullYear());
  }

  function stepCalendar(direction: -1 | 1) {
    if (calendarView === "days") setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + direction, 1));
    if (calendarView === "months") setVisibleMonth((current) => new Date(current.getFullYear() + direction, current.getMonth(), 1));
    if (calendarView === "years") setVisibleMonth((current) => new Date(current.getFullYear() + direction * 12, current.getMonth(), 1));
  }

  function selectMonth(month: number) {
    if (!monthIsAvailable(visibleYear, month)) return;
    setVisibleMonth(new Date(visibleYear, month, 1));
    setCalendarView("days");
  }

  function selectYear(year: number) {
    if (!yearIsAvailable(year)) return;
    let month = visibleMonth.getMonth();
    if (minDate?.getFullYear() === year) month = Math.max(month, minDate.getMonth());
    if (maxDate?.getFullYear() === year) month = Math.min(month, maxDate.getMonth());
    setVisibleMonth(new Date(year, month, 1));
    setCalendarView("days");
  }

  return (
    <div id={id} className={`jf-calendar ${range ? "jf-calendar--range" : ""}`} role="dialog" aria-label={`Escolher ${label}`} onKeyDown={(event) => { if (event.key === "Escape") onEscape(); }}>
      <div className="jf-calendar__header">
        <button type="button" aria-label={calendarView === "years" ? "Anos anteriores" : calendarView === "months" ? "Ano anterior" : "Mês anterior"} disabled={!stepIsAvailable(-1)} onClick={() => stepCalendar(-1)}><ChevronLeft size={16} /></button>
        {calendarView === "days" ? (
          <div className="jf-calendar__period">
            <button type="button" aria-label={`Escolher mês, atual ${monthLabel}`} aria-expanded={false} onClick={() => setCalendarView("months")}>{monthLabel}<ChevronDown size={13} /></button>
            <button type="button" aria-label={`Escolher ano, atual ${visibleYear}`} aria-expanded={false} onClick={() => setCalendarView("years")}>{visibleYear}<ChevronDown size={13} /></button>
          </div>
        ) : (
          <strong>{calendarView === "months" ? visibleYear : `${yearGridStart}–${yearGridEnd}`}</strong>
        )}
        <button type="button" aria-label={calendarView === "years" ? "Próximos anos" : calendarView === "months" ? "Próximo ano" : "Próximo mês"} disabled={!stepIsAvailable(1)} onClick={() => stepCalendar(1)}><ChevronRight size={16} /></button>
      </div>
      {calendarView === "months" && (
        <div className="jf-calendar__picker-grid jf-calendar__picker-grid--months" role="group" aria-label={`Meses de ${visibleYear}`}>
          {calendarMonths.map((month, index) => <button key={month} type="button" className={visibleMonth.getMonth() === index ? "is-current" : ""} aria-pressed={visibleMonth.getMonth() === index} disabled={!monthIsAvailable(visibleYear, index)} onClick={() => selectMonth(index)}>{month}</button>)}
        </div>
      )}
      {calendarView === "years" && (
        <div className="jf-calendar__picker-grid jf-calendar__picker-grid--years" role="group" aria-label="Escolher ano">
          {visibleYears.map((year) => <button key={year} type="button" className={visibleYear === year ? "is-current" : ""} aria-pressed={visibleYear === year} disabled={!yearIsAvailable(year)} onClick={() => selectYear(year)}>{year}</button>)}
        </div>
      )}
      {calendarView === "days" && <>
        {range && (
          <div className="jf-calendar__range-status" aria-live="polite">
            <span><small>Início</small><strong>{selectedStart ? formatDate(selectedStart) : "Selecione..."}</strong></span>
            <ChevronRight size={15} aria-hidden="true" />
            <span><small>Fim</small><strong>{selectedEnd ? formatDate(selectedEnd) : "Selecione..."}</strong></span>
          </div>
        )}
        <div className="jf-calendar__grid-scroll" role="region" aria-label="Dias do calendário; role horizontalmente se necessário" tabIndex={0}>
        <div className="jf-calendar__weekdays" aria-hidden="true">{weekDays.map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
        <div className="jf-calendar__days" role="group" aria-label={`Dias de ${monthLabel} de ${visibleYear}`} onPointerLeave={() => setHoveredRangeEnd("")}>
          {Array.from({ length: 42 }, (_, index) => {
            const dayNumber = index - firstDayOffset + 1;
            if (dayNumber < 1 || dayNumber > daysInMonth) return <span key={index} aria-hidden="true" />;
            const dayDate = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), dayNumber);
            const dayValue = dateToIso(dayDate);
            const unavailable = Boolean((min && dayValue < min) || (max && dayValue > max));
            const isRangeStart = range && selectedStart === dayValue;
            const isRangeEnd = range && selectedEnd === dayValue;
            const previewEnd = selectedEnd || hoveredRangeEnd;
            const isPreviewRange = range && !selectedEnd && Boolean(selectedStart && hoveredRangeEnd && hoveredRangeEnd >= selectedStart);
            const isInRange = range && Boolean(selectedStart && previewEnd && dayValue > selectedStart && dayValue < previewEnd);
            const isSelected = range ? isRangeStart || isRangeEnd : selectedStart === dayValue;
            const dateLabel = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(dayDate);
            const classNames = [
              isSelected ? "is-selected" : "",
              isRangeStart ? "is-range-start" : "",
              isRangeEnd ? "is-range-end" : "",
              isInRange ? "is-in-range" : "",
              isPreviewRange && isInRange ? "is-range-preview" : "",
              todayIso === dayValue ? "is-today" : "",
            ].filter(Boolean).join(" ");
            return (
              <button
                key={dayValue}
                type="button"
                className={classNames}
                aria-label={dateLabel}
                aria-pressed={isSelected || isInRange}
                disabled={unavailable}
                onClick={() => onSelectDate(dayValue)}
                onPointerEnter={() => {
                  if (range && selectedStart && !selectedEnd && !unavailable && dayValue >= selectedStart) setHoveredRangeEnd(dayValue);
                }}
                onFocus={() => {
                  if (range && selectedStart && !selectedEnd && !unavailable && dayValue >= selectedStart) setHoveredRangeEnd(dayValue);
                }}
              >
                {dayNumber}
              </button>
            );
          })}
        </div></div><small className="jf-calendar__scroll-hint">Deslize para ver todos os dias.</small>
      </>}
    </div>
  );
}

export function DateField({
  label,
  helpText,
  error,
  requiredLabel,
  id,
  name,
  value,
  defaultValue,
  min,
  max,
  disabled = false,
  onValueChange,
  className = "",
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const selectedValue = value ?? internalValue;
  const generatedId = useId();
  const buttonId = id ?? generatedId;
  const calendarId = `${buttonId}-calendar`;
  const rootRef = useFloatingMenu(open, () => setOpen(false));

  function selectDate(nextValue: string) {
    if (value === undefined) setInternalValue(nextValue);
    onValueChange?.(nextValue);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`jf-field jf-date ${open ? "is-open" : ""} ${error ? "is-error" : ""} ${className}`}>
      <span className="jf-field__label">
        <b>{label}{requiredLabel&&<> <RequiredMarker/></>}</b>
      </span>
      <div className="jf-floating-field">
        <button
          id={buttonId}
          type="button"
          className="jf-control jf-date__control"
          aria-describedby={error||helpText?`${buttonId}-message`:undefined}
          aria-label={`${label}${requiredLabel?" (obrigatório)":""}: ${selectedValue ? formatDate(selectedValue) : "Selecione a data"}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={calendarId}
          disabled={disabled}
          onClick={() => {
            setOpen((current) => !current);
          }}
          onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        >
          <CalendarDays size={17} aria-hidden="true" />
          <span className={selectedValue ? "" : "is-placeholder"}>{selectedValue?formatDate(selectedValue):fieldPlaceholder({label,placeholder:"Selecione a data...",disabled,selection:true})}</span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && (
          <CalendarPanel id={calendarId} label={label} initialDate={dateFromIso(selectedValue) ?? new Date()} min={min} max={max} selectedStart={selectedValue} onSelectDate={selectDate} onEscape={() => setOpen(false)} />
        )}
      </div>
      {name && <input type="hidden" name={name} value={selectedValue} />}
      {(error || helpText) && <small id={`${buttonId}-message`} className="jf-field__message" role={error?"alert":undefined}>{error ?? helpText}</small>}
    </div>
  );
}

export function DateRangeField({
  label,
  helpText,
  error,
  requiredLabel,
  id,
  startName,
  endName,
  value,
  defaultValue,
  min,
  max,
  disabled = false,
  onValueChange,
  className = "",
}: DateRangeFieldProps) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState<DateRangeValue>(defaultValue ?? { start: "", end: "" });
  const selectedRange = value ?? internalValue;
  const generatedId = useId();
  const buttonId = id ?? generatedId;
  const calendarId = `${buttonId}-calendar`;
  const rootRef = useFloatingMenu(open, () => setOpen(false));

  function commitRange(nextValue: DateRangeValue) {
    if (value === undefined) setInternalValue(nextValue);
    onValueChange?.(nextValue);
  }

  function selectRangeDate(nextDate: string) {
    if (!selectedRange.start || selectedRange.end || nextDate < selectedRange.start) {
      commitRange({ start: nextDate, end: "" });
      return;
    }
    commitRange({ start: selectedRange.start, end: nextDate });
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`jf-field jf-date jf-date-range ${open ? "is-open" : ""} ${error ? "is-error" : ""} ${className}`}>
      <span className="jf-field__label">
        <b>{label}{requiredLabel&&<> <RequiredMarker/></>}</b>
      </span>
      <div className="jf-floating-field">
        <button
          id={buttonId}
          type="button"
          className="jf-control jf-date__control jf-date-range__control"
          aria-describedby={error||helpText?`${buttonId}-message`:undefined}
          aria-label={`${label}${requiredLabel?" (obrigatório)":""}: ${selectedRange.start?formatDateRange(selectedRange):"Selecione o período"}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={calendarId}
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        >
          <CalendarDays size={17} aria-hidden="true" />
          <span className={selectedRange.start ? "" : "is-placeholder"}>{selectedRange.start?formatDateRange(selectedRange):fieldPlaceholder({label,placeholder:"Selecione o período...",disabled,selection:true})}</span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && (
          <CalendarPanel
            id={calendarId}
            label={label}
            initialDate={dateFromIso(selectedRange.start || selectedRange.end) ?? new Date()}
            min={min}
            max={max}
            selectedStart={selectedRange.start}
            selectedEnd={selectedRange.end}
            range
            onSelectDate={selectRangeDate}
            onEscape={() => setOpen(false)}
          />
        )}
      </div>
      {startName && <input type="hidden" name={startName} value={selectedRange.start} />}
      {endName && <input type="hidden" name={endName} value={selectedRange.end} />}
      {(error || helpText) && <small id={`${buttonId}-message`} className="jf-field__message" role={error?"alert":undefined}>{error ?? helpText}</small>}
    </div>
  );
}

type SelectFieldProps = FieldBaseProps & {
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  allowCreate?: boolean;
  createPlaceholder?: string;
  onCreateOption?: (label: string) => void;
};

export function SelectField({
  label,
  helpText,
  error,
  requiredLabel,
  icon: Icon,
  value,
  options,
  placeholder = "Selecione uma opção...",
  onValueChange,
  disabled = false,
  allowCreate = false,
  createPlaceholder = "Nome da nova opção",
  onCreateOption,
  className = "",
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [newOption, setNewOption] = useState("");
  const buttonId = useId();
  const menuId = `${buttonId}-options`;
  const rootRef = useFloatingMenu(open, () => setOpen(false));
  const selectedOption = options.find((option) => option.value === value);

  function createOption() {
    const nextOption = newOption.trim();
    if (!nextOption || !onCreateOption) return;
    onCreateOption(nextOption);
    setNewOption("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`jf-field jf-select ${open ? "is-open" : ""} ${error ? "is-error" : ""} ${className}`}>
      <span className="jf-field__label">
        <b>{label}{requiredLabel&&<> <RequiredMarker/></>}</b>
      </span>
      <div className="jf-floating-field">
        <button
          id={buttonId}
          type="button"
          className="jf-control jf-select__control"
          aria-describedby={error||helpText?`${buttonId}-message`:undefined}
          aria-label={`${label}${requiredLabel?" (obrigatório)":""}: ${selectedOption?.label?.trim() || "Selecione uma opção"}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "ArrowDown") setOpen(true);
          }}
        >
          {Icon && <Icon size={17} aria-hidden="true" />}
          <span className={selectedOption?.label?.trim() ? "" : "is-placeholder"}>{selectedOption?.label?.trim() || fieldPlaceholder({label,placeholder,disabled,selection:true})}</span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && (
          <div id={menuId} className="jf-select__menu">
            <div className="jf-select__options" role="listbox" aria-labelledby={buttonId}>
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={value === option.value}
                  onClick={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                >
                  <span>
                    <strong>{option.label}</strong>
                    {option.description && <small>{option.description}</small>}
                  </span>
                  {value === option.value && <Check size={15} aria-hidden="true" />}
                </button>
              ))}
            </div>
            {allowCreate && onCreateOption && (
              <div className="jf-create-option-shell">
                <div className="jf-create-option">
                  <input
                    type="text"
                    value={newOption}
                    placeholder={fieldPlaceholder({label:"Nova opção",placeholder:createPlaceholder})}
                    aria-label={createPlaceholder}
                    onChange={(event) => setNewOption(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); createOption(); }
                      if (event.key === "Escape") setOpen(false);
                    }}
                  />
                  <button type="button" aria-label="Adicionar nova opção" disabled={!newOption.trim()} onClick={createOption}><Plus size={15} /></button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {(error || helpText) && <small id={`${buttonId}-message`} className="jf-field__message" role={error?"alert":undefined}>{error ?? helpText}</small>}
    </div>
  );
}

type MultiSelectFieldProps = FieldBaseProps & {
  values: string[];
  options: SelectOption[];
  placeholder?: string;
  onValuesChange: (values: string[]) => void;
  disabled?: boolean;
  allowCreate?: boolean;
  createPlaceholder?: string;
  onCreateOption?: (label: string) => void;
};

export function MultiSelectField({
  label,
  helpText,
  error,
  requiredLabel,
  icon: Icon,
  values,
  options,
  placeholder = "Selecione opções...",
  onValuesChange,
  disabled = false,
  allowCreate = false,
  createPlaceholder = "Nome da nova opção",
  onCreateOption,
  className = "",
}: MultiSelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [newOption, setNewOption] = useState("");
  const buttonId = useId();
  const menuId = `${buttonId}-options`;
  const rootRef = useFloatingMenu(open, () => setOpen(false));

  function toggleValue(value: string) {
    onValuesChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  function createOption() {
    const nextOption = newOption.trim();
    if (!nextOption || !onCreateOption) return;
    onCreateOption(nextOption);
    setNewOption("");
  }

  return (
    <div ref={rootRef} className={`jf-field jf-multiselect ${open ? "is-open" : ""} ${error ? "is-error" : ""} ${className}`}>
      <span className="jf-field__label">
        <b>{label}{requiredLabel&&<> <RequiredMarker/></>}</b>
      </span>
      <div className="jf-floating-field">
        <button
          id={buttonId}
          type="button"
          className="jf-control jf-multiselect__control"
          aria-describedby={error||helpText?`${buttonId}-message`:undefined}
          aria-label={`${label}${requiredLabel?" (obrigatório)":""}: ${values.length?values.map(value=>options.find(option=>option.value===value)?.label??value).join(", "):"Selecione opções"}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "ArrowDown") setOpen(true);
          }}
        >
          {Icon && <Icon size={17} aria-hidden="true" />}
          <span className="jf-multiselect__value">
            {values.length ? (
              values.map((value) => {
                const option = options.find((item) => item.value === value);
                return <i key={value}>{option?.label ?? value}</i>;
              })
            ) : (
              <em>{fieldPlaceholder({label,placeholder,disabled,selection:true,multiple:true})}</em>
            )}
          </span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && (
          <div
            id={menuId}
            className="jf-multiselect__menu"
          >
            <div className="jf-multiselect__options" role="listbox" aria-multiselectable="true" aria-labelledby={buttonId}>
              {options.map((option) => {
                const selected = values.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => toggleValue(option.value)}
                  >
                    <span className="jf-choice-box">{selected && <Check size={13} aria-hidden="true" />}</span>
                    <span>
                      <strong>{option.label}</strong>
                      {option.description && <small>{option.description}</small>}
                    </span>
                  </button>
                );
              })}
            </div>
            {allowCreate && onCreateOption && (
              <div className="jf-create-option-shell">
                <div className="jf-create-option">
                  <input
                    type="text"
                    value={newOption}
                    placeholder={fieldPlaceholder({label:"Nova opção",placeholder:createPlaceholder})}
                    aria-label={createPlaceholder}
                    onChange={(event) => setNewOption(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); createOption(); }
                      if (event.key === "Escape") setOpen(false);
                    }}
                  />
                  <button type="button" aria-label="Adicionar nova opção" disabled={!newOption.trim()} onClick={createOption}><Plus size={15} /></button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {(error || helpText) && <small id={`${buttonId}-message`} className="jf-field__message" role={error?"alert":undefined}>{error ?? helpText}</small>}
    </div>
  );
}

type FileUploadFieldProps = FieldBaseProps & {
  disabled?: boolean;
  maxBytes?:number;
  stateLabel?:string;
  previewUrl?:string;
  stored?:boolean;
  onRemove?:()=>void;
  value: string | null;
  accept: string;
  emptyHint: string;
  variant?: "file" | "picture";
  onFileChange: (file: File | null) => void;
  onSelectionAttempt?:()=>void;
};

export function FileUploadField({
  label,
  value,
  accept,
  emptyHint,
  variant = "file",
  disabled = false,
  maxBytes,previewUrl,stored=false,onRemove,stateLabel,
  error,helpText,
  onFileChange,onSelectionAttempt,
  className = "",
}: FileUploadFieldProps) {
  const inputId = useId();
  const [dragActive,setDragActive]=useState(false),[uploadError,setUploadError]=useState('');
  const [selectedFile,setSelectedFile]=useState<File|null>(null);
  const dragDepth=useRef(0),messageId=inputId+'-message';
  function choose(files:File[]){
    if(disabled||!files.length)return;
    onSelectionAttempt?.();
    if(files.length!==1){setUploadError('Envie um arquivo por vez.');return}
    if(!fileMatchesAccept(files[0],accept)){setUploadError('Formato não permitido. Confira os formatos indicados.');return}
    if(maxBytes&&files[0].size>maxBytes){setUploadError(`Envie um arquivo de até ${Math.round(maxBytes/1048576)} MB.`);return}
    setUploadError('');setSelectedFile(files[0]);onFileChange(files[0]);
  }
  const message=error||uploadError||helpText;
  const displayedValue=value?.trim()||null;
  const guidance=emptyHint.trim()||"Selecione o arquivo...";
  const EmptyIcon = variant === "picture" ? ImagePlus : FileText;
  const FilledIcon = variant === "picture" ? FileImage : FileCheck2;
  const StateIcon = displayedValue ? FilledIcon : EmptyIcon;

  return (
    <div className={`jf-field jf-upload-field ${error||uploadError?'is-error':''}`}>
    <label className={`jf-upload jf-upload--${variant} ${displayedValue ? "is-filled" : ""} ${dragActive?'is-dragging':''} ${disabled?'is-disabled':''} ${className}`} htmlFor={inputId} aria-disabled={disabled}
      onDragEnter={event=>{event.preventDefault();if(!disabled){dragDepth.current++;setDragActive(true)}}}
      onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect=disabled?'none':'copy'}}
      onDragLeave={event=>{event.preventDefault();if(--dragDepth.current<=0){dragDepth.current=0;setDragActive(false)}}}
      onDrop={event=>{event.preventDefault();event.stopPropagation();dragDepth.current=0;setDragActive(false);choose(Array.from(event.dataTransfer.files))}}>

      <input
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-describedby={message?messageId:undefined}
        aria-invalid={!!(error||uploadError)}
        onChange={(event: ChangeEvent<HTMLInputElement>) => { choose(Array.from(event.target.files??[])); event.target.value = ""; }}
      />
      <span className="jf-upload__icon">{displayedValue&&variant==='picture'&&(previewUrl||selectedFile)?(previewUrl?<img src={previewUrl} alt="Prévia do arquivo enviado"/>:selectedFile?<UploadImagePreview key={fileKey(selectedFile)} file={selectedFile}/>:null):<StateIcon size={21} aria-hidden="true" />}</span>
      <span className="jf-upload__content">
        <strong>{label}</strong>
        <small className="jf-upload__state" aria-live="polite">{stateLabel||(displayedValue?(stored?"Arquivo enviado":"Arquivo selecionado"):"Nenhum arquivo selecionado")}</small>
        <small className="jf-upload__filename" title={displayedValue ?? undefined}>{displayedValue ?? guidance}</small>
      </span>
      <em>
        {displayedValue ? <Check size={15} aria-hidden="true" /> : <UploadCloud size={15} aria-hidden="true" />}
        {displayedValue ? "Trocar" : "Selecionar"}
      </em>
    </label>
    {displayedValue&&onRemove&&<ActionButton variant="quiet" className="jf-upload__remove" type="button" disabled={disabled} onClick={()=>{setSelectedFile(null);setUploadError('');onRemove()}} aria-label={`Remover ${label}`}>Remover arquivo</ActionButton>}
    {message&&<small id={messageId} className="jf-field__message" role={error||uploadError?'alert':undefined}>{message}</small>}
    </div>
  );
}

type MultiFileUploadFieldProps = FieldBaseProps & {
  files: File[];
  accept: string;
  emptyHint: string;
  variant?: "file" | "picture";
  maxFiles?: number;
  disabled?:boolean;
  maxBytes?:number;
  onFilesChange: (files: File[]) => void;
};

function fileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function UploadImagePreview({ file }: { file: File }) {
  const [previewUrl] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(previewUrl), [previewUrl]);
  return file.type==='image/svg+xml'||file.name.toLowerCase().endsWith('.svg')?<FileImage className="jf-upload-svg-preview" aria-label="SVG: prévia após conversão segura no servidor" size={32}/>:<img src={previewUrl} alt={`Prévia de ${file.name}`} />;
}

export function MultiFileUploadField({
  label,
  helpText,
  error,
  requiredLabel,
  files,
  accept,
  emptyHint,
  variant = "file",
  maxFiles = 8,
  disabled=false,maxBytes,
  onFilesChange,
  className = "",
}: MultiFileUploadFieldProps) {
  const [dragActive, setDragActive] = useState(false),[uploadError,setUploadError]=useState('');
  const dragDepth=useRef(0);
  const inputId = useId();
  const messageId = `${inputId}-message`;
  const StateIcon = variant === "picture" ? Images : Files;
  const hasFiles = files.length > 0;

  function addFiles(nextFiles: File[]) {
    if(disabled||!nextFiles.length)return;
    const knownFiles = new Set(files.map(fileKey));let invalid=false;
    const acceptedFiles = nextFiles.filter(file=>{if(!fileMatchesAccept(file,accept)||maxBytes&&file.size>maxBytes){invalid=true;return false}const key=fileKey(file);if(knownFiles.has(key))return false;knownFiles.add(key);return true});
    const next=[...files,...acceptedFiles].slice(0,maxFiles);
    setUploadError(invalid?'Alguns arquivos excedem o tamanho ou o formato permitido. Confira as instruções.':files.length+acceptedFiles.length>maxFiles?`Limite de ${maxFiles} arquivos.`:acceptedFiles.length===0?'Esse arquivo já foi selecionado.':'');
    if(next.length!==files.length)onFilesChange(next);
  }

  function removeFile(file: File) {
    const targetKey = fileKey(file);setUploadError('');
    onFilesChange(files.filter((item) => fileKey(item) !== targetKey));
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();event.stopPropagation();dragDepth.current=0;
    setDragActive(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div className={`jf-multi-upload-field ${error||uploadError ? "is-error" : ""} ${className}`}>
      <label className="jf-field__label" htmlFor={inputId}>
        <b>{label}</b>
        <i>{requiredLabel ?? `${files.length}/${maxFiles}`}</i>
      </label>
      <label
        className={`jf-multi-upload jf-multi-upload--${variant} ${hasFiles ? "is-filled" : ""} ${dragActive ? "is-dragging" : ""} ${disabled?"is-disabled":""}`}
        htmlFor={inputId}
        aria-disabled={disabled}
        onDragEnter={(event) => { event.preventDefault(); if(!disabled){dragDepth.current++;setDragActive(true)} }}
        onDragOver={(event) => {event.preventDefault();event.dataTransfer.dropEffect=disabled?"none":"copy"}}
        onDragLeave={()=>{if(--dragDepth.current<=0){dragDepth.current=0;setDragActive(false)}}}
        onDrop={handleDrop}
      >
        <input
          id={inputId}
          type="file"
          accept={accept}
          multiple
          disabled={disabled}
          aria-invalid={!!(error||uploadError)}
          aria-describedby={helpText || error || uploadError ? messageId : undefined}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <span className="jf-multi-upload__icon"><StateIcon size={22} aria-hidden="true" /></span>
        <span className="jf-multi-upload__content">
          <strong>{hasFiles ? `${files.length} ${files.length === 1 ? "item selecionado" : "itens selecionados"}` : variant === "picture" ? "Adicione imagens..." : "Adicione arquivos..."}</strong>
          <small>{hasFiles ? `Você ainda pode adicionar ${Math.max(0, maxFiles - files.length)} item(ns).` : emptyHint}</small>
        </span>
        <em><UploadCloud size={15} aria-hidden="true" />{hasFiles ? "Adicionar" : "Selecionar"}</em>
      </label>
      {hasFiles && variant === "file" && (
        <div className="jf-multi-upload__list" aria-label="Arquivos selecionados">
          {files.map((file) => (
            <div key={fileKey(file)}>
              <span><FileCheck2 size={17} aria-hidden="true" /></span>
              <div><strong title={file.name}>{file.name}</strong><small>{formatFileSize(file.size)}</small></div>
              <button type="button" disabled={disabled} aria-label={`Remover ${file.name}`} onClick={() => removeFile(file)}><X size={15} aria-hidden="true" /></button>
            </div>
          ))}
        </div>
      )}
      {hasFiles && variant === "picture" && (
        <div className="jf-multi-upload__gallery" aria-label="Imagens selecionadas">
          {files.map((file) => (
            <div key={fileKey(file)}>
              <UploadImagePreview file={file} />
              <span title={file.name}>{file.name}</span>
              <button type="button" disabled={disabled} aria-label={`Remover ${file.name}`} onClick={() => removeFile(file)}><X size={15} aria-hidden="true" /></button>
            </div>
          ))}
        </div>
      )}
      {(error || uploadError || helpText) && <small id={messageId} role={error||uploadError?"alert":undefined} className="jf-field__message">{error || uploadError || helpText}</small>}
    </div>
  );
}

type ToggleSwitchProps = {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function ToggleSwitch({ label, description, checked, onCheckedChange, disabled = false }: ToggleSwitchProps) {
  return (
    <div className="jf-toggle-row">
      <div>
        <strong>{label}</strong>
        {description && <span>{description}</span>}
      </div>
      <button
        type="button"
        className={`jf-toggle ${checked ? "is-active" : ""}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

type ChoiceFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  label: ReactNode;
};

export function CheckboxField({ label, ...inputProps }: ChoiceFieldProps) {
  return (
    <label className="jf-choice">
      <input {...inputProps} type="checkbox" />
      <span className="jf-choice-box"><Check size={14} aria-hidden="true" /></span>
      {label}
    </label>
  );
}

export function RadioField({ label, ...inputProps }: ChoiceFieldProps) {
  return (
    <label className="jf-choice jf-choice--radio">
      <input {...inputProps} type="radio" />
      <span className="jf-choice-box" />
      {label}
    </label>
  );
}

type RichTextFieldProps = {
  name?:string;error?:string;required?:boolean;
  maxLength?:number;
  label: string;
  placeholder?: string;
  initialHtml?: string;
  value?: string;
  textOnly?: boolean;
  resetKey?: string|number;
  onChange?: (html: string) => void;
};

export function RichTextField({ label, placeholder: suppliedPlaceholder = "Escreva o texto...", initialHtml = "", value, textOnly=true, resetKey, onChange,maxLength=4000,name,error:suppliedError,required }: RichTextFieldProps) {
  const contextualError=useFieldError(name);const error=suppliedError??contextualError;
  const placeholder=fieldPlaceholder({label,placeholder:suppliedPlaceholder,multiline:true});
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const emittedRef=useRef<string|undefined>(undefined);
  const [initial] = useState(textOnly?sanitizeRichText(value??initialHtml):initialHtml);
  const sourceRef=useRef<HTMLTextAreaElement>(null);
  const [source,setSource]=useState(()=>richTextSource(value??initialHtml));
  const sourceEmitted=useRef<string|undefined>(undefined),sourceVersion=useRef(resetKey);
  useEffect(()=>{if(value!==undefined&&(value!==sourceEmitted.current||sourceVersion.current!==resetKey))setSource(richTextSource(value));sourceVersion.current=resetKey},[value,resetKey]);
  function changeSource(next:string){if(next.length>maxLength)return;setSource(next);const html=renderRichText(next.replace(/\n/g,'<br>'));sourceEmitted.current=html;onChange?.(html)}
  function sourceFormat(tag:string){const editor=sourceRef.current;if(!editor)return;const start=editor.selectionStart,end=editor.selectionEnd;const open=`[${tag}]`,close=`[/${tag}]`;changeSource(source.slice(0,start)+open+source.slice(start,end)+close+source.slice(end));requestAnimationFrame(()=>{editor.focus();editor.setSelectionRange(start+open.length,end+open.length)})}
  const parameterHelp=<FocusPopover showCloseAction={false} label="Parâmetros de formatação" triggerVariant="quiet" triggerContent={<Info size={16}/>}><strong>Formatação rápida</strong><dl className="jf-rich-parameters"><dt>Cor do texto</dt><dd><code>[color=#4169E1]Texto[/color]</code></dd><dt>Estilo</dt><dd><code>[b]negrito[/b] · [i]itálico[/i] · [u]sublinhado[/u]</code></dd><dt>Tamanho</dt><dd><code>[size=24]Texto[/size]</code><span>16, 18, 24 ou 32 px.</span></dd><dt>Atalhos · Ctrl ou ⌘</dt><dd><span>B: negrito · I: itálico · U: sublinhado.</span></dd></dl></FocusPopover>;
  const [imageError, setImageError] = useState("");
  useStatusSoundForMessage(imageError, "danger");
  const [size, setSize] = useState("3");
  const errorId = useId();

  function saveSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode) && editorRef.current?.contains(selection.focusNode)) selectionRef.current = selection.getRangeAt(0).cloneRange();
  }
  function restoreSelection() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const saved = selectionRef.current;
    const range = saved && editor.contains(saved.commonAncestorContainer) ? saved : document.createRange();
    if (range !== saved) { range.selectNodeContents(editor); range.collapse(false); }
    selection?.removeAllRanges(); selection?.addRange(range);
  }
  function changed() {
    const editor = editorRef.current;
    if (!editor) return;
    const empty = !editor.textContent?.trim() && !editor.querySelector("img");
    editor.dataset.empty = String(empty);
    const next=empty?"":textOnly?renderRichText(editor.innerHTML):editor.innerHTML;emittedRef.current=next;onChange?.(next);
    saveSelection();
  }
  useEffect(() => {
    const editor = editorRef.current;
    if (editor) {
      editor.innerHTML = initial;
      editor.dataset.empty = String(!editor.textContent?.trim() && !editor.querySelector("img"));
    }
  }, [initial]);
  useEffect(()=>{const editor=editorRef.current;if(value!==undefined&&value!==emittedRef.current&&editor&&document.activeElement!==editor){const html=textOnly?sanitizeRichText(value):value;if(editor.innerHTML!==html)editor.innerHTML=html;editor.dataset.empty=String(!editor.textContent?.trim())}},[value,textOnly]);
  function format(command: string, value?: string) {
    restoreSelection();
    document.execCommand(command, false, value);
    changed();
  }
  function addImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setImageError("Selecione uma imagem PNG, JPG, WEBP ou GIF de até 5 MB."); return;
    }
    setImageError("");
    const reader = new FileReader();
    reader.onerror = () => setImageError("Não foi possível ler a imagem. Tente novamente.");
    reader.onload = () => {
      if (!editorRef.current || typeof reader.result !== "string") return;
      format("insertImage", reader.result);
    };
    reader.readAsDataURL(file);
  }
  if(textOnly)return <div className={`jf-rich-text-field jf-field ${error?"is-error":""}`}><label className="jf-field__label" htmlFor={`${errorId}-source`}><b>{label}{required&&<> <RequiredMarker/></>}</b></label><div className="jf-rich-text"><div className="jf-rich-text__toolbar" role="toolbar" aria-label="Formatação de texto"><button type="button" aria-label="Negrito" onMouseDown={e=>e.preventDefault()} onClick={()=>sourceFormat('b')}><Bold size={16}/></button><button type="button" aria-label="Itálico" onMouseDown={e=>e.preventDefault()} onClick={()=>sourceFormat('i')}><Italic size={16}/></button><button type="button" aria-label="Sublinhado" onMouseDown={e=>e.preventDefault()} onClick={()=>sourceFormat('u')}><Underline size={16}/></button>{parameterHelp}</div><textarea name={name} required={required} aria-invalid={Boolean(error)} aria-describedby={error?`${errorId}-feedback`:undefined} ref={sourceRef} id={`${errorId}-source`} className="jf-rich-text__source" maxLength={maxLength} aria-label={label} placeholder={placeholder} value={source} onKeyDown={e=>{if(e.nativeEvent.isComposing||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey))return;const tag=({b:'b',i:'i',u:'u'} as Record<string,string>)[e.key.toLowerCase()];if(tag){e.preventDefault();sourceFormat(tag)}}} onChange={e=>changeSource(e.target.value)} rows={4}/></div>{error&&<small id={`${errorId}-feedback`}>{error}</small>}</div>;
  return <div className="jf-rich-text-field"><span className="jf-field__label"><b>{label}</b></span>
    <div className="jf-rich-text">
      <div className="jf-rich-text__toolbar" role="toolbar" aria-label="Formatação de texto">
        <button type="button" aria-label="Negrito" title="Negrito" onMouseDown={e => e.preventDefault()} onClick={() => format("bold")}><Bold size={16}/></button>
        <button type="button" aria-label="Itálico" title="Itálico" onMouseDown={e => e.preventDefault()} onClick={() => format("italic")}><Italic size={16}/></button>
        <button type="button" aria-label="Lista" title="Lista" onMouseDown={e => e.preventDefault()} onClick={() => format("insertUnorderedList")}><List size={16}/></button>
        {!textOnly&&<button type="button" aria-label="Adicionar link" title="Adicionar link" onMouseDown={e => e.preventDefault()} onClick={() => format("createLink", "https://jobforged.com")}><Link2 size={16}/></button>}
        {!textOnly&&<button type="button" aria-label="Adicionar imagem" title="Adicionar imagem" onMouseDown={e => e.preventDefault()} onClick={() => { saveSelection(); inputRef.current?.click(); }}><ImagePlus size={16}/></button>}
        {!textOnly&&<div className="jf-rich-text__sizes" role="group" aria-label="Tamanho do texto">
          {([{"value":"3","label":"16"},{"value":"4","label":"18"},{"value":"5","label":"24"},{"value":"6","label":"32"}] as const).map(option => <button key={option.value} type="button" className="jf-rich-text__size" aria-label={`Texto de ${option.label} pixels`} title={`${option.label} px`} aria-pressed={size === option.value} onMouseDown={e => e.preventDefault()} onClick={() => { setSize(option.value); format("fontSize", option.value); }}>{option.label}</button>)}
        </div>}
        {parameterHelp}
        <button type="button" aria-label="Remover formatação" onMouseDown={e=>e.preventDefault()} onClick={()=>format("removeFormat")}>Aa</button>
      </div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={addImage}/>
      <div className="jf-rich-text__body">
        <div ref={editorRef} className="jf-rich-text__editor" role="textbox" aria-label={label} aria-multiline="true" aria-placeholder={placeholder} aria-describedby={imageError ? errorId : undefined} data-empty={!initial} contentEditable suppressContentEditableWarning onPaste={event=>{if(textOnly){event.preventDefault();format("insertHTML",sanitizeRichText(event.clipboardData.getData("text/html")||event.clipboardData.getData("text/plain")))}}} onDrop={event=>{if(textOnly)event.preventDefault()}} onInput={changed} onMouseUp={saveSelection} onKeyUp={saveSelection} onBlur={saveSelection}/>
        <span className="jf-rich-text__placeholder" aria-hidden="true">{placeholder}</span>
      </div>
    </div>
    {imageError && <p className="jf-rich-text__error" id={errorId} role="alert">{imageError}</p>}
  </div>;
}
