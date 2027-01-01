import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { dialogStyle } from '@sponsorcoin/spcoin-common/styles';
// the shared styles come from a package with its own copy of the CSS types; the shapes are the same
const css = (style) => style;
const WALLET_HEIGHT = 700;
export default function CloseConfirm({ onConfirm, onCancel }) {
    return (_jsx("div", { role: "dialog", "aria-modal": "true", style: { ...css(dialogStyle.backdrop), alignItems: 'flex-start', justifyContent: 'center' }, children: _jsx("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: `min(100%, ${WALLET_HEIGHT}px)` }, children: _jsxs("div", { style: { ...css(dialogStyle.formCard), border: '2px solid #ef4444' }, children: [_jsx("p", { style: { ...css(dialogStyle.title), color: '#FFD700', textAlign: 'center' }, children: "Close Merit Wallet?" }), _jsx("p", { style: css(dialogStyle.message), children: "Your wallet stays on this device, encrypted with your password." }), _jsx("button", { type: "button", autoFocus: true, onClick: onConfirm, style: css(dialogStyle.primaryButton(false)), children: "Close" }), _jsx("button", { type: "button", onClick: onCancel, style: css(dialogStyle.cancelButton), children: "Cancel" })] }) }) }));
}
