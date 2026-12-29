// File: src/platform/saveFileAs.ts
//
// 2026-12-28 (owner: "the save recovery file should open up an operating system file saving app"): the computer's own Save As window, where the person picks the folder and the name.
// A browser refuses that window to a page framed by another origin (the wallet inside /iframe), so there the wallet opens a small window of its OWN origin with one button that opens it: the file's content never goes to the framing page.
import { saveWindowStyle } from '@sponsorcoin/spcoin-common/styles';

export type SaveFileAsResult = 'saved' | 'cancelled' | 'unsupported';

type Picker = (options: { suggestedName: string }) => Promise<{ name: string; createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }> }>;
type PickerWindow = Window & { showSaveFilePicker?: Picker };

function framedByAnotherOrigin(): boolean {
  try {
    void window.top!.location.href;
    return false;
  } catch {
    return true;
  }
}

async function pickAndWrite(view: PickerWindow, name: string, blob: Blob): Promise<SaveFileAsResult> {
  try {
    const handle = await view.showSaveFilePicker!({ suggestedName: name });
    const file = await handle.createWritable();
    await file.write(blob);
    await file.close();
    return 'saved';
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') return 'cancelled';
    throw error;
  }
}

export function saveFileAs(name: string, content: string, mimeType: string): Promise<SaveFileAsResult> {
  const own = window as PickerWindow;
  if (!own.showSaveFilePicker) return Promise.resolve('unsupported');
  const blob = new Blob([content], { type: mimeType });
  if (!framedByAnotherOrigin()) return pickAndWrite(own, name, blob);
  const popup = window.open('', '_blank', 'popup,width=420,height=260') as PickerWindow | null;
  if (!popup?.showSaveFilePicker) {
    popup?.close();
    return Promise.resolve('unsupported');
  }
  return new Promise((resolve, reject) => {
    const page = popup.document;
    page.title = 'Save file';
    Object.assign(page.body.style, saveWindowStyle.page);
    const text = page.createElement('p');
    text.textContent = name;
    const button = page.createElement('button');
    button.type = 'button';
    button.textContent = 'Choose where to save';
    Object.assign(button.style, saveWindowStyle.button);
    page.body.append(text, button);
    let choosing = false;
    const watch = window.setInterval(() => {
      if (popup.closed && !choosing) finish(() => resolve('cancelled'));
    }, 500);
    const finish = (done: () => void) => {
      window.clearInterval(watch);
      popup.close();
      done();
    };
    button.addEventListener('click', () => {
      choosing = true;
      pickAndWrite(popup, name, blob).then((result) => finish(() => resolve(result)), (error) => finish(() => reject(error)));
    });
  });
}
