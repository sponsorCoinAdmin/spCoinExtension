export type UpdateFetch = (url: string, init?: {
    method?: string;
}) => Promise<{
    status: number;
    json: () => Promise<any>;
}>;
export interface UpdateResult {
    ok: boolean;
    message: string;
    status?: number;
}
/** one line per chain, e.g. "Ethereum updated 3 h ago, Base updated just now" */
export declare function describeStatus(body: any): string;
export declare function readTopTokensStatus(baseUrl: string, doFetch?: UpdateFetch): Promise<UpdateResult>;
export declare function startTopTokensUpdate(baseUrl: string, doFetch?: UpdateFetch): Promise<UpdateResult>;
export interface ProgressAnswer {
    ok: boolean;
    running: boolean;
    lines: string[];
    next: number;
}
/** the run's new progress lines from line `since` on (GET ?since=n); never throws */
export declare function readTopTokensProgress(baseUrl: string, since: number, doFetch?: UpdateFetch): Promise<ProgressAnswer>;
/** the text MESSAGE_PANEL shows: a headline, then the newest `keep` lines with the NEWEST FIRST (the panel is small and starts at the top), then how many older ones were left out */
export declare function progressMessage(title: string, all: readonly string[], running: boolean, keep?: number): string;
