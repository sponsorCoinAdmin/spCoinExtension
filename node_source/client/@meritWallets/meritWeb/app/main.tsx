// File: app/main.tsx
//
// 2026-11-25 (owner: meritWeb runs by itself): the page that runs the Merit Wallet web app on localhost:3101. The wallet itself is mounted by ./wallet (shared with the popup page, popup.tsx).
import './app.css';
import { mountWallet } from './wallet';

mountWallet();
