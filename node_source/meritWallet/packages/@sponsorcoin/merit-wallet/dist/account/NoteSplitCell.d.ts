import React from 'react';
export type NoteCellState = 'idle' | 'noChange' | 'blocked' | 'saving';
export default function NoteSplitCell({ label, onPress, state, title }: {
    label: string;
    onPress?: () => void;
    state?: NoteCellState;
    title?: string;
}): React.JSX.Element;
