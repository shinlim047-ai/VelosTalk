//velostalk/lib/cloudinary.ts
import { File } from 'expo-file-system';

export async function uploadAvatar(uri: string): Promise<string> {
  const cloud = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD!;
  const preset = process.env.EXPO_PUBLIC_CLOUDINARY_PRESET!;

  const formData = new FormData();
  // Use expo-file-system's File instead of { uri, type, name }
  formData.append('file', new File(uri));
  formData.append('upload_preset', preset);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
    { method: 'POST', body: formData }
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Upload failed: ${res.status} ${body}`);
  }
  const json = await res.json();
  return `${json.secure_url}?ts=${Date.now()}`;
}