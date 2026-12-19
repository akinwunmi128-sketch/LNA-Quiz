import { createAdminClient } from '@/lib/supabase/admin';
import { compressImageToWebP } from '@/lib/utils/compression';

export const AVATAR_BUCKET = 'participant-avatars';

export async function uploadParticipantAvatar(file: File, participantId: string) {
  const compressed = await compressImageToWebP(file, 500 * 1024);
  const path = participantId + '/' + Date.now() + '.webp';
  const admin = createAdminClient();
  const { error } = await admin.storage.from(AVATAR_BUCKET).upload(path, compressed, {
    contentType: 'image/webp', upsert: true, cacheControl: '3600',
  });
  if (error) throw error;
  const { data } = admin.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl, size: compressed.size };
}


