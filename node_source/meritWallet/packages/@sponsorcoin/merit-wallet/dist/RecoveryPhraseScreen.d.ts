export interface RecoveryPhraseScreenProps {
    /** The space-separated words, shown once. */
    recoveryPhrase: string;
    /** A one-time second recovery factor. Shown only during first setup. */
    recoveryCode?: string;
    /** The person confirmed they saved it (the phrase is dropped from memory first). */
    onContinue(): void;
    /** Hide the words when the page is hidden or after a time limit (default true: the extension). The web wallet's first run passes false: its phrase cannot be shown again, so it must not vanish before it is saved. */
    autoHide?: boolean;
    /** Draws the back arrow at the top left. Omitted: no arrow (the wallet already exists, so going back would need the host to discard it). */
    onBack?(): void;
    /** The code was chosen or generated on the previous page, so it is not shown again here (the checkbox and the copy icon stay). */
    hideCodeText?: boolean;
}
export default function RecoveryPhraseScreen({ recoveryPhrase, recoveryCode, onContinue, autoHide, onBack, hideCodeText }: RecoveryPhraseScreenProps): import("react").JSX.Element;
