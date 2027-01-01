import { type MeritWalletLocation } from '@sponsorcoin/spcoin-panels';
export interface DisplayWebConfigSectionProps {
    location?: MeritWalletLocation;
    onLocationChange?: (loc: MeritWalletLocation) => void;
    showBackgroundPage?: boolean;
    onShowBackgroundPageChange?: (show: boolean) => void;
    modalMode?: boolean;
    onModalModeChange?: (modal: boolean) => void;
}
export default function DisplayWebConfigSection({ location, onLocationChange, showBackgroundPage, onShowBackgroundPageChange, modalMode, onModalModeChange, }: DisplayWebConfigSectionProps): import("react").JSX.Element;
