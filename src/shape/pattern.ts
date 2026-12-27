/* What the text of several properties has to match, and how to say it */
export const FULL_ADDRESS = { pattern: String.raw`^https?://\S+$`, message: 'a full address, such as https://example.org/' } as const

export const LANGUAGE_TAG = { pattern: '^[a-z]{2,3}(-[A-Za-z0-9]+)*$', message: 'a language tag, such as en or pt-BR' } as const
