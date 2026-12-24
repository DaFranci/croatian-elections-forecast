import { useMemo, useState } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis } from 'recharts'
import { ApprovalSeries } from '../../types/approval'
import { cn } from '@/lib/utils'

// Categorical slots 1-6 of the validated palette, assigned to terms in chronological order
const TERM_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17']

// Calendar months from the month a term began to a survey month (the first month is 0)
const monthsIn = (termStart: string, month: string) => {
    const [ty, tm] = termStart.split('-').map(Number)
    const [y, m] = month.split('-').map(Number)
    return (y - ty) * 12 + (m - tm)
}

type Row = { m: number } & Record<string, number | null>
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`)

// Net approval (approve minus disapprove) of each term, by months in office, so terms can be
// compared at the same point in their mandate
function NetApprovalChart({ series }: { series: ApprovalSeries }) {
    const [hovered, setHovered] = useState<number | null>(null)

    const { rows, terms, maxMonth, yMax } = useMemo(() => {
        const byMonth = new Map<number, Row>()
        const stats = series.terms.map(() => ({ sum: 0, n: 0, first: Infinity, last: null as number | null }))
        for (const p of series.points) {
            const m = monthsIn(series.terms[p.term].start, p.month)
            const row = byMonth.get(m) ?? ({ m } as Row)
            const net = Math.round((p.approve - p.disapprove) * 10) / 10
            row[`net${p.term}`] = net
            row[`a${p.term}`] = p.approve
            row[`d${p.term}`] = p.disapprove
            byMonth.set(m, row)
            const s = stats[p.term]
            s.sum += net; s.n += 1; s.first = Math.min(s.first, m); s.last = net
        }
        const rows = [...byMonth.values()].sort((a, b) => a.m - b.m)
        const terms = series.terms.map((t, i) => ({ ...t, i, color: TERM_COLORS[i % TERM_COLORS.length], ...stats[i] }))
            .filter(t => t.n > 0)
        // Bridge a gap of one or two months by interpolating on the rows in between (not shown in
        // the tooltip); a longer gap stays empty, so the line breaks
        for (const t of terms) {
            const k = `net${t.i}`
            let prev: Row | null = null
            for (const r of rows) {
                if (typeof r[k] !== 'number') continue
                if (prev && r.m - prev.m <= 3) {
                    for (const mid of rows) {
                        if (mid.m > prev.m && mid.m < r.m && typeof mid[k] !== 'number') {
                            const f = (mid.m - prev.m) / (r.m - prev.m)
                            mid[k] = (prev[k] as number) + f * ((r[k] as number) - (prev[k] as number))
                            mid[`interp${t.i}`] = 1
                        }
                    }
                }
                prev = r
            }
        }
        const maxAbs = Math.max(...rows.flatMap(r => terms.map(t => Math.abs((r[`net${t.i}`] as number) ?? 0))))
        return { rows, terms, maxMonth: Math.max(...rows.map(r => r.m)), yMax: Math.max(40, Math.ceil(maxAbs / 10) * 10) }
    }, [series])

    const ticks = Array.from({ length: Math.floor(maxMonth / 12) + 1 }, (_, i) => i * 12)
    const dim = (i: number) => hovered !== null && hovered !== i

    const renderTooltip = ({ active, label }: TooltipProps<number, string>) => {
        if (!active || typeof label !== 'number') return null
        const row = rows.find(r => r.m === label)
        if (!row) return null
        const shown = terms.filter(t => typeof row[`net${t.i}`] === 'number' && !row[`interp${t.i}`])
        if (!shown.length) return null
        return (
            <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
                <p className="font-semibold text-slate-900">{label}. mjesec mandata</p>
                <div className="mt-1 space-y-0.5">
                    {shown.map(t => (
                        <div key={t.i} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-slate-600">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} />
                                {t.label}
                            </span>
                            <span className="tabular-nums">
                                <span className="font-semibold text-slate-900">{signed(row[`net${t.i}`] as number)}</span>
                                <span className="text-slate-400"> ({row[`a${t.i}`]} / {row[`d${t.i}`]})</span>
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        )
    }

    return (
        <div>
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {terms.map(t => (
                    <button
                        key={t.i}
                        onMouseEnter={() => setHovered(t.i)}
                        onMouseLeave={() => setHovered(null)}
                        className={cn('flex items-center gap-1.5 transition-opacity', dim(t.i) && 'opacity-40')}
                    >
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                        <span className="font-medium text-slate-600">{t.label}</span>
                        <span className="text-slate-500">
                            prosjek <span className="font-semibold tabular-nums text-slate-900">{signed(Math.round(t.sum / t.n))}</span>
                            {t.n < 6 && <span className="text-slate-400"> (samo {t.n} {t.n === 1 ? 'mjesec' : t.n < 5 ? 'mjeseca' : 'mjeseci'})</span>}
                        </span>
                    </button>
                ))}
            </div>

            <div className="h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={rows} margin={{ top: 5, right: 12, bottom: 14, left: -12 }}>
                        <CartesianGrid stroke="#e2e8f0" vertical={false} />
                        <XAxis
                            dataKey="m"
                            type="number"
                            domain={[0, Math.max(12, maxMonth)]}
                            ticks={ticks}
                            tickFormatter={m => (m === 0 ? 'početak' : `${m / 12}. god.`)}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={{ stroke: '#cbd5e1' }}
                            tickLine={false}
                            label={{ value: 'vrijeme od početka mandata', position: 'insideBottom', offset: -10, fontSize: 11, fill: '#94a3b8' }}
                        />
                        <YAxis
                            domain={[-yMax, yMax]}
                            ticks={Array.from({ length: yMax / 10 * 2 + 1 }, (_, i) => -yMax + i * 10).filter(v => v % 20 === 0)}
                            tickFormatter={v => signed(v)}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <ReferenceLine y={0} stroke="#94a3b8" />
                        <Tooltip content={renderTooltip} cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }} />
                        {terms.map(t => (
                            <Line
                                key={t.i}
                                dataKey={`net${t.i}`}
                                stroke={t.color}
                                strokeWidth={2}
                                strokeOpacity={dim(t.i) ? 0.15 : 1}
                                dot={(props: { cx?: number; cy?: number; payload?: Row; key?: string }) =>
                                    props.cx !== undefined && props.cy !== undefined && props.payload && !props.payload[`interp${t.i}`] &&
                                    typeof props.payload[`net${t.i}`] === 'number' ? (
                                        <circle key={props.key} cx={props.cx} cy={props.cy} r={1.75} fill={t.color} fillOpacity={dim(t.i) ? 0.15 : 1} />
                                    ) : <g key={props.key} />}
                                activeDot={{ r: 4, stroke: 'white', strokeWidth: 2 }}
                                isAnimationActive={false}
                            />
                        ))}
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>
    )
}

export default NetApprovalChart
