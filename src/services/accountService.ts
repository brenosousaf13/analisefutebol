import { supabase } from '../lib/supabase';
import { uploadNoteImage } from './storageService';

/**
 * Foto de perfil: sobe a imagem para o bucket `zona14` (mesmas regras e limite
 * das imagens de anotação, caminho `analyses/<user_id>/…`) e guarda a URL em
 * `user_metadata.avatar_url`. Não precisa de migration. O AuthContext recebe o
 * evento USER_UPDATED e a foto muda sozinha em todas as telas.
 */
export async function updateAvatar(file: File): Promise<void> {
    const url = await uploadNoteImage(file);
    const { error } = await supabase.auth.updateUser({ data: { avatar_url: url } });
    if (error) throw new Error(error.message);
}

/** Volta para as iniciais. O arquivo antigo fica no bucket (é público e pequeno). */
export async function removeAvatar(): Promise<void> {
    const { error } = await supabase.auth.updateUser({ data: { avatar_url: null } });
    if (error) throw new Error(error.message);
}

/** Troca a senha de quem já está logado. */
export async function changePassword(password: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
}
