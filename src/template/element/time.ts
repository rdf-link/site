/* A date, as its day alone or with its time: see utils/date.ts. The datetime
   attribute has it as written, so one without a time stays without one. */
import { html } from '../../utils/markup.ts'

export default function time(date: string, format: (date: string) => string) {
  return html`<time datetime="${date}">${format(date)}</time>`
}
