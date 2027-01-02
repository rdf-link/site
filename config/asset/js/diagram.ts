/* Draws the Mermaid diagrams of a page, each in place of the code block with its text, which
   stays without JavaScript, or when it can't be drawn */
import mermaid from 'mermaid'

mermaid.initialize({ startOnLoad: false })

for (const [index, block] of [...document.querySelectorAll('.language-mermaid')].entries()) {
  try {
    const { svg } = await mermaid.render(`diagram-${index}`, block.textContent ?? '')
    const figure = document.createElement('figure')
    figure.innerHTML = svg
    block.replaceWith(figure)
  } catch (error) {
    console.error(error)
  }
}
