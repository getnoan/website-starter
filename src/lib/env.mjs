// Kept apart from every file that names a key, so a build never copies a key's value into its output.
export const env = (name) => import.meta.env?.[name] ?? process.env[name] ?? '';
