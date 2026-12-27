/* startDate as start date */
export const inWords = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, (_, end, start) => `${end} ${start.toLowerCase()}`)

export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/* The name of a term, or of a place in a page: what is after the last / or # of its address */
export const localName = (address: string) => address.replace(/^.*[/#]/, '')

/* The name of the type that a file declares: MusicEvent for music-event */
export const typeName = (file: string) =>
  file.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')
