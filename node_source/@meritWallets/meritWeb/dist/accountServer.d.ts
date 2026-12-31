export type DataSourceId = 'test' | 'prod' | 'local' | 'popup';
export interface DataSource {
    id: DataSourceId;
    name: string;
    url: string;
}
export declare const DATA_SOURCES: readonly DataSource[];
export declare const devPopup: () => boolean;
/** The sources this page may choose from, in the order the Config lists them: Local and Popup only on a localhost page. */
export declare function availableDataSources(): readonly DataSource[];
/** This machine's own server as this page reaches it: the page's own address on the popup, localhost:3000 on the web app's page. */
export declare function localMachineId(): DataSourceId;
/** What the Config's Data Source control offers (2026-12-16, owner): sponsorcoin.org, and on a localhost page also this machine. Any other page is offered nothing: its data always comes from sponsorcoin.org. */
export declare function dataSourceChoices(): readonly {
    id: DataSourceId;
    name: string;
    url: string;
}[];
/** The data source in force: the saved choice, else sponsorcoin.org (2026-12-16, owner: the default is the server on every page, localhost included). */
export declare function readDataSourceId(): DataSourceId;
export declare function writeDataSourceId(id: DataSourceId): void;
export declare function subscribeDataSource(listener: () => void): () => void;
export declare function dataSourceUrl(id: DataSourceId): string;
/** The address of the account service in use (the chosen data source). */
export declare function accountServiceUrl(): string;
/** Where the dev popup reads account records: the chosen source; for this machine, the web app itself (the popup's own address answers the accounts path from its bundle). */
export declare function popupRecordUrl(): string;
/** The site this wallet is open on: the Popup on a localhost page, Prod (sponsorcoin.org) anywhere else. */
export declare function activeSiteId(): DataSourceId;
/** The sites the Update Top Tokens section can tick: Popup only on a localhost page; Local is the same server as the Popup, so it is not offered. */
export declare function updateSites(): readonly DataSource[];
