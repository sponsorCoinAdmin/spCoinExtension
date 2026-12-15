import { panelNav } from '@sponsorcoin/spcoin-exchange-engine';

export interface EngineVisibility {
  uniSelectVisible: boolean;
  zeroXEngineVisible: boolean;
}

interface EngineSetters {
  setUniswapEngine(checked: boolean): void;
  setZeroXEngine(checked: boolean): void;
}

let engineSetters: EngineSetters | null = null;

export function registerEngineSetters(setters: EngineSetters): () => void {
  engineSetters = setters;
  return () => {
    if (engineSetters === setters) engineSetters = null;
  };
}

export function getEngineSetters(): EngineSetters | null {
  return engineSetters;
}

export function readEngineVisibility(): EngineVisibility {
  return {
    uniSelectVisible: panelNav.isVisible('UNI_BUY_SELECT_PANEL'),
    zeroXEngineVisible: panelNav.isVisible('ZERO_X_BUY_SELECT_PANEL'),
  };
}
