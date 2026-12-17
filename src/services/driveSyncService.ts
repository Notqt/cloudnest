import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type { PhotoMemory } from '../types';
import { CloudnestNativeBridge } from './storageService';

function dataUrlToBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:(.*?);/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function savePhotoLocallyToDevice(
  photo: PhotoMemory
): Promise<{ saved: boolean; folder: string }> {
  if (!Capacitor.isNativePlatform()) {
    return { saved: false, folder: 'Browser storage' };
  }

  const base64 = dataUrlToBase64(photo.dataUrl);
  try {
    const res = await CloudnestNativeBridge.savePhotoToCloudnestFolder({
      fileName: photo.fileName,
      base64Data: base64,
    });
    if (res?.ok) {
      return { saved: true, folder: res.folder || 'Pictures/Cloudnest' };
    }
  } catch {
    // Request permissions on retry if denied initially, then fallback to Documents/Cloudnest
    try {
      await CloudnestNativeBridge.requestAppPermissions();
      const retry = await CloudnestNativeBridge.savePhotoToCloudnestFolder({
        fileName: photo.fileName,
        base64Data: base64,
      });
      if (retry?.ok) {
        return { saved: true, folder: retry.folder || 'Pictures/Cloudnest' };
      }
    } catch {
      // Fallback below
    }
  }

  try {
    await Filesystem.writeFile({
      path: `Cloudnest/${photo.fileName}`,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    });
    return { saved: true, folder: 'Documents/Cloudnest' };
  } catch {
    return { saved: false, folder: '' };
  }
}

export function downloadPhotoToBrowser(photo: PhotoMemory): void {
  const blob = dataUrlToBlob(photo.dataUrl);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = photo.fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
