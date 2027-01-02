/* startDate as start date */
export const inWords = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, (_, end, start) => `${end} ${start.toLowerCase()}`)

export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/* The name of a term, or of a place in a page: what is after the last / or # of its address */
export const localName = (address: string) => address.replace(/^.*[/#]/, '')

/* The name of a type as that of a file: music-event for MusicEvent */
export const fileName = (type: string) => inWords(type).replaceAll(' ', '-').toLowerCase()

/* A text as an identifier: ink-and-paper for Ink & paper. Some have a name, for C, C++ and C# to differ */
export const slug = (text: string) => text.toLowerCase().replaceAll('&', ' and ').replaceAll('+', ' plus ').replaceAll('#', ' sharp ').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || encodeURIComponent(text.trim())
