// L'adresse du projet et la cle "publishable" ne sont pas secretes : elles sont faites
// pour etre visibles dans l'application. La cle "secret" ne doit JAMAIS apparaitre ici.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://qjvjqlzuwfjfuuqdvuua.supabase.co';
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_j-jREghLxWxdfegsW3DHjw_TmQsuMlt';
