// Published approval ratings (public/data/approval/approval.json)

export interface ApprovalTerm {
    label: string; // e.g. "Milanović, 1. mandat"
    start: string; // YYYY-MM-DD the term began; it ends where the next one starts
}

export interface ApprovalPoint {
    month: string; // YYYY-MM survey month
    term: number; // index into the series' terms: the term in office during fieldwork
    approve: number; // % of all respondents
    disapprove: number;
    dontKnow: number | null; // not always published
    source: string; // URL of the article the figures come from
}

export interface ApprovalSeries {
    id: string;
    title: string;
    question: string; // what respondents were asked, in short
    from: string; // YYYY-MM-DD the chart starts (the first term may have begun earlier)
    terms: ApprovalTerm[];
    notes?: { start: string; end: string; text: string }[]; // explanations written over stretches without data
    points: ApprovalPoint[];
}

// An election period, shaded on the charts
export interface ApprovalEvent {
    label: string;
    start: string; // YYYY-MM-DD
    end: string;
}

export interface ApprovalData {
    updated: string;
    source: string;
    events: ApprovalEvent[];
    series: ApprovalSeries[];
}
