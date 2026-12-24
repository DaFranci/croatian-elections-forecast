// Published approval ratings (public/data/approval/approval.json)

export interface ApprovalTerm {
    label: string; // e.g. "Milanović, 1. mandat"
    start: string; // YYYY-MM-DD the term began; it ends where the next one starts
}

export interface ApprovalPoint {
    month: string; // YYYY-MM survey month
    approve: number; // % of all respondents
    disapprove: number;
    dontKnow: number | null; // not always published
    source: string; // URL of the article the figures come from
}

export interface ApprovalSeries {
    id: string;
    title: string;
    question: string; // what respondents were asked, in short
    terms: ApprovalTerm[];
    points: ApprovalPoint[];
}

export interface ApprovalData {
    updated: string;
    source: string;
    series: ApprovalSeries[];
}
