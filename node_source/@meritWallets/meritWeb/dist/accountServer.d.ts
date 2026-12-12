export type DataSourceId = 'test' | 'prod' | 'local' | 'popup';
export interface DataSource {
    id: DataSourceId;
    name: string;
    url: string;
}
export declare const DATA_SOURCES: readonly DataSource[];
/** The sources this page may choose from, in the order the Config lists them: Popup only on a localhost page. */
export declare function availableDataSources(): readonly DataSource[];
/** The data source in force: the saved choice, else Local on a localhost page and Prod anywhere else. */
export declare function readDataSourceId(): DataSourceId;
export declare function writeDataSourceId(id: DataSourceId): void;
export declare function subscribeDataSource(listener: () => void): () => void;
export declare function dataSourceUrl(id: DataSourceId): string;
/** The address of the account service in use (the chosen data source). */
export declare function accountServiceUrl(): string;
/** The site this wallet is open on: the Popup on a localhost page, Prod (sponsorcoin.org) anywhere else. */
export declare function activeSiteId(): DataSourceId;
/** The sites the Update Top Tokens section can tick: Popup only on a localhost page; Local is the same server as the Popup, so it is not offered. */
export declare function updateSites(): readonly DataSource[];
