import React from 'react';
import { type DataSourceId } from './accountServer';
export interface DataSourcePanelProps {
    /** sign in to a site with the active (owner/admin) account and give back its bearer token; undefined when the host cannot sign */
    signIn?: (baseUrl: string) => Promise<string>;
}
/** which ticked site builds and which receive the copy */
export declare function planUpdate(ticked: readonly DataSourceId[], active: DataSourceId): {
    build: DataSourceId;
    send: DataSourceId[];
} | null;
export default function DataSourcePanel(props: DataSourcePanelProps): React.JSX.Element;
