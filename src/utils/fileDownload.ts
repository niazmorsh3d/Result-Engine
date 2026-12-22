export interface SaveFileResult {
  ok: boolean;
  path?: string;
  pendingPicker?: boolean;
  error?: string;
}

interface AndroidFileSaveApi {
  saveBase64?: (
    base64Data: string,
    filename: string,
    mimeType: string,
  ) => string | void;
}

interface DesktopFileBridgeApi {
  saveFile?: (base64Data: string, filename: string, mimeType: string) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () =>
      reject(reader.error || new Error('Failed to encode file data'));
    reader.readAsDataURL(blob);
  });
}

export async function saveBlobFile(
  blob: Blob,
  filename: string,
  mimeType?: string,
): Promise<SaveFileResult> {
  const safeMime = mimeType || blob.type || 'application/octet-stream';

  const androidSave = (
    window as unknown as {AndroidFileSave?: AndroidFileSaveApi}
  ).AndroidFileSave;

  if (androidSave && typeof androidSave.saveBase64 === 'function') {
    try {
      const base64 = await blobToBase64(blob);
      const rawRes = androidSave.saveBase64(base64, filename, safeMime);
      if (typeof rawRes === 'string' && rawRes.trim().startsWith('{')) {
        const parsed = JSON.parse(rawRes) as SaveFileResult;
        return parsed;
      }
      return {ok: true, path: `Downloads/${filename}`};
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ফাইল সেভ করা যায়নি',
      };
    }
  }

  const desktopBridge = (
    window as unknown as {DesktopPdfBridge?: DesktopFileBridgeApi}
  ).DesktopPdfBridge;

  if (desktopBridge && typeof desktopBridge.saveFile === 'function') {
    try {
      const base64 = await blobToBase64(blob);
      desktopBridge.saveFile(base64, filename, safeMime);
      return {ok: true};
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ফাইল সেভ করা যায়নি',
      };
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return {ok: true};
}
