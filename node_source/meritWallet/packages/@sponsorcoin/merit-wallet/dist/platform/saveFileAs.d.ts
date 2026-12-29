export type SaveFileAsResult = 'saved' | 'cancelled' | 'unsupported';
export declare function saveFileAs(name: string, content: string, mimeType: string): Promise<SaveFileAsResult>;
