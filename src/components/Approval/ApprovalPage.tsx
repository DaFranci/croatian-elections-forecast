import { useEffect, useState } from 'react'
import { loadApproval } from '../../utils/dataLoader'
import { ApprovalData } from '../../types/approval'
import { Page, Section } from '../Layout/Page'
import ApprovalChart, { monthLabel, sharedDomain } from './ApprovalChart'
import NetApprovalChart from './NetApprovalChart'

const NET_TITLES: Record<string, string> = {
    president: 'Neto odobravanje predsjednika po mandatima',
    government: 'Neto odobravanje Vlade po mandatima',
}

function ApprovalPage() {
    const [data, setData] = useState<ApprovalData | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        loadApproval().then(setData).catch(() => setError(true))
    }, [])

    if (error) {
        return <p className="p-8 text-center text-slate-500">Podaci o odobravanju trenutno nisu dostupni.</p>
    }
    if (!data) {
        return (
            <div className="flex flex-1 items-center justify-center">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
            </div>
        )
    }

    const months = data.series.flatMap(s => s.points.map(p => p.month)).sort()
    const lastMonth = months[months.length - 1]
    const domain = sharedDomain(data.series)
    const firstYear = months[0]?.slice(0, 4)

    return (
        <Page
            title="Odobravanje rada predsjednika i Vlade"
            subtitle={`${data.source}${lastMonth ? ` · zadnje istraživanje: ${monthLabel(lastMonth)}` : ''}`}
        >
            {data.series.map(s => (
                <Section key={s.id} title={s.title} description={s.question}>
                    <ApprovalChart series={s} events={data.events} domain={domain} />
                </Section>
            ))}

            {data.series.map(s => (
                <Section
                    key={`net-${s.id}`}
                    title={NET_TITLES[s.id] ?? s.title}
                    description="Udio onih koji odobravaju minus udio onih koji ne odobravaju, prema vremenu od početka mandata, kako bi se mandati mogli usporediti u istoj fazi."
                >
                    <NetApprovalChart series={s} />
                </Section>
            ))}

            <section className="px-1 text-xs leading-relaxed text-slate-500">
                <h2 className="mb-1 font-semibold text-slate-600">O podacima</h2>
                <p>
                    Udjeli su postotak svih ispitanika, kako ih je objavio Dnevnik Nove TV; ostatak do 100% su oni koji ne
                    znaju ili nemaju stav. Svaka točka je jedno mjesečno istraživanje, pripisano mandatu koji je trajao
                    tijekom terenskog dijela. Mjeseci za koje rezultati nisu objavljeni ili nisu pronađeni izostavljeni su;
                    linija premošćuje jedan ili dva takva mjeseca, a prekida se kod duljih praznina. Sivo su označena
                    izborna razdoblja (od raspuštanja Sabora do nove Vlade, odnosno od početka studenoga do drugog kruga
                    predsjedničkih izbora), kada je Crobarometar uglavnom mjerio izborne namjere umjesto odobravanja.
                    Ipsos ne pita o premijeru zasebno, nego o radu Vlade. Od svibnja 2026. Ipsos anketira putem online
                    panela umjesto osobnim intervjuom, pa je od tada nešto više onih koji ne znaju. Podaci su od {firstYear}.;
                    Vlada Jadranke Kosor na vlasti je od srpnja 2009., pa njezina linija počinje kasnije u mandatu.
                </p>
            </section>
        </Page>
    )
}

export default ApprovalPage
