import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function saveAndShareJsonBackup(
  filename: string,
  jsonContent: string
): Promise<{ savedPath?: string; shared: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { shared: false };
  }

  const writeResult = await Filesystem.writeFile({
    path: filename,
    data: jsonContent,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
    recursive: true,
  });

  await Share.share({
    title: filename,
    text: `My Daily Hisab Backup (${filename})`,
    url: writeResult.uri,
    dialogTitle: 'Save or Share Backup JSON',
  });

  return { savedPath: writeResult.uri, shared: true };
}
