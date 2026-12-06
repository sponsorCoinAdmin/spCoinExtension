import{I as i,c as $,p as d,l as T,L as h,a as S,b as m}from"./index-DGbhEnmH.js";function R(e){switch(e){case i.EMPTY_INPUT:return"🕳️";case i.INVALID_HEX_INPUT:return"🚫";case i.VALIDATE_ADDRESS:return"📬";case i.INCOMPLETE_ADDRESS:return"✂️";case i.INVALID_ADDRESS_INPUT:return"❓";case i.TEST_DUPLICATE_INPUT:return"🧪";case i.DUPLICATE_INPUT_ERROR:return"❌";case i.VALIDATE_PREVIEW:return"🖼️";case i.VALIDATE_LOCAL_NATIVE_TOKEN:return"📁";case i.VALIDATE_EXISTS_ON_CHAIN:return"🛰️";case i.CONTRACT_NOT_FOUND_ON_BLOCKCHAIN:return"📵";case i.RESOLVE_ERC20_ASSET:return"📊";case i.VALIDATE_ERC20_ASSET_ERROR:return"❗";case i.RETURN_VALIDATED_ASSET:return"✅";case i.CLOSE_SELECT_PANEL:return"🔒";default:return"➖"}}function D(){return Object.keys($.FEED_TYPE).filter(e=>isNaN(Number(e)))}function p(e){const t=D();if(!t.length)return e;const s=t.map(o=>o.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),r=new RegExp(`\\s*(?:•\\s*)?(?:${s})\\s*$`),n=new RegExp(`^(\\s*🧮\\s*)(?:${s})\\s+`);let a=e.replace(r,"");return a=a.replace(n,"$1"),a}function g(e,t){if(!e?.length){if(t?.header){const n=p(t.header);return t?.withSeparator?`${_()}
${n}`:n}return"No FSM trace found."}const s=[];for(let n=0;n<e.length;n++){const a=e[n];(n===0||a!==e[n-1])&&s.push(a)}const r=[];for(let n=0;n<s.length;n++){const a=s[n],o=n===0?"🟢":"🟡",N=n===s.length-1;r.push(`${o} ${R(a)} ${i[a]}(${a})${N?"":" →"}`)}if(t?.header){const n=p(t.header);return t?.withSeparator?`${_()}
${n}
${r.join(`
`)}`:`${n}
${r.join(`
`)}`}return r.join(`
`)}function _(){return"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"}const l="━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━";function C(e,t,s){return`🧮 ${d.SP_COIN_DISPLAY[e]} FSM Address: ${t}`}const O=g,L="latestFSMTraceLines",u=h;function f(){const e=T(u);if(e)return e;const t=T(L)??"";return t&&(S(u,t),m(L)),t}function c(e){return e.replace(/\r\n/g,`
`)}function A(e){return e.endsWith(`
`)?e:`${e}
`}function P(e){const t=c(e);S(u,t?A(t):"")}function F(e){const t=c(f()),s=t?t.split(`
`):[],r=s.indexOf(l),n=r>=0?s.slice(r+1).join(`
`).trimStart():t.trimStart(),o=`${c(e).replace(/\n+$/g,"")}
${l}`;P(n?`${o}
${n}`:o)}function E(e){const t=f(),s=Array.isArray(e)?e.join(`
`):e,r=t?A(c(t)):"",n=s?A(c(s)):"",a=`${r}${n}`;S(u,a)}let I="";function y(e){return e.length?e.map(t=>JSON.stringify(t)).join(","):"[]"}function V(e){const t=(e??"").replace(/\r\n/g,`
`).split(`
`);if((t[0]??"").trim()!=="FSM State Transitions")return[];const s=(t[1]??"").trim();if(!s)return[];try{const r=JSON.parse(`[${s}]`);return Array.isArray(r)?r.filter(n=>Array.isArray(n)).map(n=>n.filter(a=>typeof a=="number").map(a=>a)).filter(n=>n.length>0):[]}catch{return[]}}function x(){let e=[],t=!1;return{onStart({containerType:s,debouncedHexInput:r,feedType:n}){const a=(r??"").trim().toLowerCase();if(t=a!==I,!t){e=[];return}e=[i.VALIDATE_ADDRESS],f().trim().length>0&&E(l),E(C(s,r)),I=a},onTransition(s,r){t&&r!==s&&e.push(r)},onFinish(){if(!t||e.length===0)return;E(O(e));const r=[...V(f()),e];F(`FSM State Transitions
${y(r)}`),e=[],t=!1}}}export{x as createLocalStorageTraceSink};
