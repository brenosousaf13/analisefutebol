import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
    addDays, firstDayOfMonth, formatLongDate, lastDayOfMonth, lastDays, monthCells, monthOf, monthTitle, shiftMonth, weekdayShort,
} from '../../utils/agendaDates';

interface Props {
    /** Data escolhida, AAAA-MM-DD. */
    value: string;
    today: string;
    /** Quantos dias a faixa mostra, terminando em hoje. */
    days: number;
    /** Data mais antiga que o calendário aceita. */
    calendarMin: string;
    onChange: (date: string) => void;
}

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Faixa com os últimos dias ("qua 11/11 … Ontem, Hoje") e um botão que abre o calendário, para
 * jogos mais antigos. ⚠️ Oculta enquanto AGENDA_DATE_NAVIGATION_ENABLED for false (plano gratuito
 * da API-Football: só libera as partidas de hoje).
 */
const DayStrip: React.FC<Props> = ({ value, today, days, calendarMin, onChange }) => {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState(() => monthOf(value));
    const rootRef = useRef<HTMLDivElement>(null);
    const activeRef = useRef<HTMLButtonElement>(null);
    const popoverId = useId();
    const strip = lastDays(today, days);

    useEffect(() => {
        activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, [value]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const canPrevMonth = firstDayOfMonth(view.year, view.month) > calendarMin;
    const canNextMonth = lastDayOfMonth(view.year, view.month) < today;

    const pick = (date: string) => {
        onChange(date);
        setOpen(false);
    };

    const label = (date: string) => (date === today ? 'Hoje' : date === addDays(today, -1) ? 'Ontem' : weekdayShort(date));

    return (
        <div ref={rootRef} className="z14-daystrip">
            <div className="z14-daystrip-days" role="group" aria-label="Dias">
                {strip.map(date => {
                    const selected = date === value;
                    return (
                        <button
                            key={date}
                            ref={selected ? activeRef : undefined}
                            type="button"
                            className={`z14-day${selected ? ' is-active' : ''}`}
                            aria-pressed={selected}
                            aria-label={formatLongDate(date)}
                            onClick={() => onChange(date)}
                        >
                            <span>{label(date)}</span>
                            <small>{date.slice(8, 10)}/{date.slice(5, 7)}</small>
                        </button>
                    );
                })}
            </div>
            <button
                type="button"
                className="z14-btn z14-btn-secondary z14-daystrip-cal"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={open ? popoverId : undefined}
                onClick={() => { if (!open) setView(monthOf(value)); setOpen(v => !v); }}
            >
                <CalendarDays size={15} />
                <span className="z14-daystrip-cal-label">Calendário</span>
            </button>

            {open && (
                <div id={popoverId} role="dialog" aria-label="Escolher data" className="z14-calendar">
                    <div className="z14-calendar-head">
                        <button type="button" className="z14-icon-btn" onClick={() => setView(v => shiftMonth(v.year, v.month, -1))} disabled={!canPrevMonth} aria-label="Mês anterior"><ChevronLeft size={16} /></button>
                        <b>{capitalize(monthTitle(view.year, view.month))}</b>
                        <button type="button" className="z14-icon-btn" onClick={() => setView(v => shiftMonth(v.year, v.month, 1))} disabled={!canNextMonth} aria-label="Próximo mês"><ChevronRight size={16} /></button>
                    </div>
                    <div className="z14-calendar-grid">
                        {WEEKDAY_INITIALS.map((letter, index) => <span key={index} aria-hidden="true" className="z14-calendar-wd">{letter}</span>)}
                        {monthCells(view.year, view.month).map((date, index) => {
                            if (!date) return <span key={`blank-${index}`} />;
                            const disabled = date < calendarMin || date > today;
                            const selected = date === value;
                            return (
                                <button
                                    key={date}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => pick(date)}
                                    aria-label={formatLongDate(date)}
                                    aria-pressed={selected}
                                    className={`z14-calendar-day${selected ? ' is-active' : ''}${date === today ? ' is-today' : ''}`}
                                >
                                    {Number(date.slice(8, 10))}
                                </button>
                            );
                        })}
                    </div>
                    <div className="z14-calendar-foot">
                        <button type="button" className="z14-btn z14-btn-secondary" onClick={() => pick(today)} disabled={value === today}>Voltar para hoje</button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DayStrip;
