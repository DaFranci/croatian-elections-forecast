import { useMemo } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis } from 'recharts'
import { ApprovalEvent, ApprovalPoint, ApprovalSeries } from '../../types/approval'

// Validated pair (light surface): passes the CVD and contrast checks
export const APPROVE = '#0f8a5f'
export const DISAPPROVE = '#d9480f'

const MONTHS = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac']
export const monthLabel = (month: string) => {
    const [y, m] = month.split('-').map(Number)
    return `${MONTHS[m - 1]} ${y}.`
}
// A survey month is plotted at its middle
export const monthTime = (month: string) => {
    const [y, m] = month.split('-').map(Number)
    return Date.UTC(y, m - 1, 15)
}
export const dayTime = (date: string) => new Date(`${date}T00:00:00Z`).getTime()

type Row = ApprovalPoint & { t: number }
type GapRow = { t: number; approve: null; disapprove: null }

// A run of three or more months without a poll breaks the lines instead of bridging it
const GAP_MS = 100 * 864e5

// The time span shared by all charts on the page, so the offices line up: from the earliest
// chart start to just after the last poll
export function sharedDomain(all: ApprovalSeries[]): [number, number] {
    const start = Math.min(...all.map(s => dayTime(s.from)))
    const lastPoll = Math.max(...all.flatMap(s => s.points.map(p => monthTime(p.month))))
    return [start, lastPoll + 12 * 864e5]
}

// Election label, written vertically inside its narrow shaded band
function EventLabel({ viewBox, value }: { viewBox?: { x: number; y: number; width: number; height: number }; value?: string }) {
    if (!viewBox) return <g />
    const x = viewBox.x + viewBox.width / 2 + 3
    const y = viewBox.y + viewBox.height - 4
    return (
        <text x={x} y={y} transform={`rotate(-90 ${x} ${y})`} fontSize={9.5} fill="#64748b">
            {value}
        </text>
    )
}

// Note over a stretch without data: wrapped to the stretch's width, in the lower part of the plot
function NoteLabel({ viewBox, value }: { viewBox?: { x: number; y: number; width: number; height: number }; value?: string }) {
    if (!viewBox || !value) return <g />
    const perLine = Math.max(12, Math.floor((viewBox.width - 16) / 5.6))
    const lines: string[] = []
    for (const word of value.split(' ')) {
        const last = lines[lines.length - 1]
        if (last && (last + ' ' + word).length <= perLine) lines[lines.length - 1] = `${last} ${word}`
        else lines.push(word)
    }
    const x = viewBox.x + viewBox.width / 2
    const y0 = viewBox.y + viewBox.height * 0.42 - (lines.length - 1) * 7
    return (
        <text x={x} y={y0} textAnchor="middle" fontSize={10.5} fill="#94a3b8" fontStyle="italic">
            {lines.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 14}>{l}</tspan>)}
        </text>
    )
}

// Approve and disapprove over time, one dot per poll, with the start of each term and the
// election periods marked
function ApprovalChart({ series, events, domain }: { series: ApprovalSeries; events: ApprovalEvent[]; domain: [number, number] }) {
    const rows = useMemo(() => series.points.map(p => ({ ...p, t: monthTime(p.month) }) as Row), [series])
    const plotted = useMemo(() => rows.flatMap((r, i): (Row | GapRow)[] =>
        i > 0 && r.t - rows[i - 1].t > GAP_MS ? [{ t: (r.t + rows[i - 1].t) / 2, approve: null, disapprove: null }, r] : [r]
    ), [rows])
    const [start, end] = domain

    // A tick on 1 January of every year
    const ticks = useMemo(() => {
        const out: number[] = []
        for (let y = new Date(start).getUTCFullYear(); Date.UTC(y, 0, 1) <= end; y++) {
            if (Date.UTC(y, 0, 1) >= start) out.push(Date.UTC(y, 0, 1))
        }
        return out
    }, [start, end])

    const last = rows[rows.length - 1]

    // Value at the end of each line, so identity does not rest on colour alone
    const endLabel = (key: 'approve' | 'disapprove', color: string) =>
        (props: { x?: number; y?: number; index?: number }) =>
            props.index === plotted.length - 1 && props.x !== undefined && props.y !== undefined ? (
                <text x={props.x + 6} y={props.y} dy={4} fontSize={11} fontWeight={600} fill="#0f172a">
                    <tspan fill={color}>●</tspan> {last[key]}%
                </text>
            ) : <g />

    const renderTooltip = ({ active, payload }: TooltipProps<number, string>) => {
        if (!active || !payload?.length) return null
        const p = payload[0].payload as Row | GapRow
        if (p.approve === null) return null
        return (
            <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
                <p className="font-semibold text-slate-900">{monthLabel(p.month)}</p>
                <p className="text-slate-500">{series.terms[p.term]?.label}</p>
                <div className="mt-1 space-y-0.5">
                    {[['Odobrava', p.approve, APPROVE], ['Ne odobrava', p.disapprove, DISAPPROVE]].map(([label, value, color]) => (
                        <div key={label} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-slate-600">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color as string }} />
                                {label}
                            </span>
                            <span className="tabular-nums font-semibold text-slate-900">{value}%</span>
                        </div>
                    ))}
                    {p.dontKnow !== null && (
                        <div className="flex items-center justify-between gap-4 text-slate-500">
                            <span className="pl-3.5">Ne zna</span>
                            <span className="tabular-nums">{p.dontKnow}%</span>
                        </div>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div>
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {[['Odobrava', APPROVE, last?.approve], ['Ne odobrava', DISAPPROVE, last?.disapprove]].map(([label, color, value]) => (
                    <span key={label} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color as string }} />
                        <span className="font-medium text-slate-600">{label}</span>
                        {value !== undefined && <span className="font-bold tabular-nums text-slate-900">{value}%</span>}
                    </span>
                ))}
                {last?.dontKnow != null && (
                    <span className="text-slate-500">ne zna <span className="font-semibold tabular-nums">{last.dontKnow}%</span></span>
                )}
                {last && <span className="text-slate-400">· {monthLabel(last.month)}</span>}
            </div>

            <div className="h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={plotted} margin={{ top: 18, right: 44, bottom: 0, left: -18 }}>
                        <CartesianGrid stroke="#e2e8f0" vertical={false} />
                        <XAxis
                            dataKey="t"
                            type="number"
                            scale="time"
                            domain={[start, end]}
                            ticks={ticks}
                            tickFormatter={t => `${new Date(t).getUTCFullYear()}.`}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={{ stroke: '#cbd5e1' }}
                            tickLine={false}
                        />
                        <YAxis
                            domain={[0, 80]}
                            ticks={[0, 20, 40, 60, 80]}
                            tickFormatter={v => `${v}%`}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={false}
                            tickLine={false}
                        />
                        {events.filter(e => dayTime(e.end) > start).map(e => (
                            <ReferenceArea
                                key={e.label}
                                x1={Math.max(dayTime(e.start), start)}
                                x2={dayTime(e.end)}
                                fill="#94a3b8"
                                fillOpacity={0.14}
                                stroke="none"
                                ifOverflow="hidden"
                                label={<EventLabel value={e.label} />}
                            />
                        ))}
                        {series.notes?.map(n => (
                            <ReferenceArea
                                key={n.start}
                                x1={Math.max(dayTime(n.start), start)}
                                x2={dayTime(n.end)}
                                fill="none"
                                stroke="none"
                                ifOverflow="hidden"
                                label={<NoteLabel value={n.text} />}
                            />
                        ))}
                        {series.terms.map((term, i) => {
                            // A term starting within about a year of the previous one gets its label a line lower
                            const close = i > 0 && dayTime(term.start) - dayTime(series.terms[i - 1].start) < 400 * 864e5
                            return (
                                <ReferenceLine
                                    key={term.start}
                                    x={Math.max(dayTime(term.start), start)}
                                    stroke="#94a3b8"
                                    strokeDasharray="3 3"
                                    label={{ value: term.label, position: 'insideTopLeft', fontSize: 11, fill: '#64748b', dy: close ? -3 : -16 }}
                                />
                            )
                        })}
                        <Tooltip content={renderTooltip} cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }} />
                        {([['approve', APPROVE], ['disapprove', DISAPPROVE]] as const).map(([key, color]) => (
                            <Line
                                key={key}
                                dataKey={key}
                                stroke={color}
                                strokeWidth={2}
                                dot={{ r: 2, fill: color, stroke: 'white', strokeWidth: 0.75 }}
                                activeDot={{ r: 4.5, stroke: 'white', strokeWidth: 2 }}
                                label={endLabel(key, color)}
                                isAnimationActive={false}
                            />
                        ))}
                    </ComposedChart>
                </ResponsiveContainer>
            </div>

            <details className="mt-3 text-xs text-slate-600">
                <summary className="cursor-pointer select-none text-slate-500 hover:text-slate-700">Tablica s izvorima</summary>
                <div className="mt-2 max-h-72 overflow-y-auto">
                    <table className="w-full tabular-nums">
                        <thead className="sticky top-0 bg-white text-left text-slate-400">
                            <tr>
                                <th className="py-1 font-medium">Mjesec</th>
                                <th className="py-1 text-right font-medium">Odobrava</th>
                                <th className="py-1 text-right font-medium">Ne odobrava</th>
                                <th className="py-1 text-right font-medium">Ne zna</th>
                                <th className="py-1 pl-3 text-right font-medium">Izvor</th>
                            </tr>
                        </thead>
                        <tbody>
                            {[...rows].reverse().map(p => (
                                <tr key={p.month} className="border-t border-slate-100">
                                    <td className="py-1">{monthLabel(p.month)}</td>
                                    <td className="py-1 text-right">{p.approve}%</td>
                                    <td className="py-1 text-right">{p.disapprove}%</td>
                                    <td className="py-1 text-right">{p.dontKnow === null ? '–' : `${p.dontKnow}%`}</td>
                                    <td className="py-1 pl-3 text-right">
                                        <a href={p.source} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">članak</a>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </div>
    )
}

export default ApprovalChart
