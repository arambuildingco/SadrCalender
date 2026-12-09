import { useEffect, useRef, useState } from 'react';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  addJalaliMonths,
  daysInJalaliMonth,
  isoToJalaliInput,
  jalaliParts,
  jalaliToIso,
  parseJalaliInput,
  toFa,
  todayJalali,
  todayJalaliKey,
  weekdayOfIso,
} from '../lib/jalali';
import { CalendarIcon, ChevronLeft, ChevronRight } from './icons';

const pad = (value: number) => String(value).padStart(2, '0');

export function JalaliDateInput({
  value,
  onChange,
  placeholder = '1405-09-16',
}: {
  value: string;
  onChange: (isoDay: string) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(isoToJalaliInput(value));
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const parts = value ? jalaliParts(value) : todayJalali();
    return { jy: parts.jy, jm: parts.jm };
  });
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(isoToJalaliInput(value));
    setInvalid(false);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const openPicker = () => {
    const parts = value ? jalaliParts(value) : todayJalali();
    setView({ jy: parts.jy, jm: parts.jm });
    setOpen(true);
  };

  const pick = (jy: number, jm: number, jd: number) => {
    onChange(jalaliToIso(jy, jm, jd));
    setOpen(false);
  };

  const today = todayJalali();
  const selectedKey = value ? isoToJalaliInput(value) : '';
  const todayKey = todayJalaliKey();
  const viewPrefix = `${view.jy}-${pad(view.jm)}`;
  const firstWeekday = weekdayOfIso(jalaliToIso(view.jy, view.jm, 1));
  const monthLength = daysInJalaliMonth(view.jy, view.jm);
  const yearFrom = Math.min(view.jy, today.jy) - 10;
  const yearTo = Math.max(view.jy, today.jy) + 10;

  return (
    <div className="date-field" ref={root}>
      <div className="date-input-row">
        <input
          dir="ltr"
          value={text}
          placeholder={placeholder}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            if (!next.trim()) {
              onChange('');
              setInvalid(false);
              return;
            }
            const iso = parseJalaliInput(next);
            setInvalid(!iso);
          }}
          onFocus={openPicker}
          onBlur={() => {
            if (!text.trim()) return;
            const iso = parseJalaliInput(text);
            if (iso) onChange(iso);
          }}
        />
        <button
          type="button"
          className="date-toggle"
          aria-label="انتخاب تاریخ از تقویم"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openPicker())}
        >
          <CalendarIcon width={17} height={17} />
        </button>
      </div>

      {open ? (
        <div className="date-pop" role="dialog" aria-label="تقویم شمسی">
          <div className="date-pop-head">
            <button
              type="button"
              className="date-nav"
              aria-label="ماه قبل"
              onClick={() => setView(addJalaliMonths(view.jy, view.jm, -1))}
            >
              <ChevronRight width={15} height={15} />
            </button>
            <select
              aria-label="ماه"
              value={view.jm}
              onChange={(event) => setView({ ...view, jm: Number(event.target.value) })}
            >
              {JALALI_MONTHS.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </select>
            <select
              aria-label="سال"
              value={view.jy}
              onChange={(event) => setView({ ...view, jy: Number(event.target.value) })}
            >
              {Array.from({ length: yearTo - yearFrom + 1 }, (_, index) => yearFrom + index).map(
                (year) => (
                  <option key={year} value={year}>
                    {toFa(year)}
                  </option>
                ),
              )}
            </select>
            <button
              type="button"
              className="date-nav"
              aria-label="ماه بعد"
              onClick={() => setView(addJalaliMonths(view.jy, view.jm, 1))}
            >
              <ChevronLeft width={15} height={15} />
            </button>
          </div>

          <div className="date-grid date-grid-head">
            {JALALI_WEEKDAYS_SHORT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="date-grid">
            {Array.from({ length: firstWeekday }, (_, index) => (
              <span key={`blank-${index}`} />
            ))}
            {Array.from({ length: monthLength }, (_, index) => index + 1).map((day) => {
              const key = `${viewPrefix}-${pad(day)}`;
              const classes = ['date-day'];
              if ((firstWeekday + day - 1) % 7 === 6) classes.push('is-friday');
              if (key === todayKey) classes.push('is-today');
              if (key === selectedKey) classes.push('is-selected');
              return (
                <button
                  key={key}
                  type="button"
                  className={classes.join(' ')}
                  onClick={() => pick(view.jy, view.jm, day)}
                >
                  {toFa(day)}
                </button>
              );
            })}
          </div>

          <div className="date-pop-foot">
            <button type="button" onClick={() => pick(today.jy, today.jm, today.jd)}>
              امروز
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setText('');
                setInvalid(false);
                setOpen(false);
              }}
            >
              پاک کردن
            </button>
          </div>
        </div>
      ) : null}

      {invalid ? (
        <div className="form-hint" style={{ color: 'var(--red)' }}>
          تاریخ شمسی معتبر نیست؛ نمونه: ۱۴۰۵-۰۹-۱۶
        </div>
      ) : (
        <div className="form-hint" dir="ltr">
          {value ? `میلادی: ${value}` : 'مثال: 1405-09-16'}
        </div>
      )}
    </div>
  );
}
