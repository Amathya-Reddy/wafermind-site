// A network chunk can end anywhere in a UTF-8 character, CRLF pair or JSON record.
// Only dispatch complete server-sent events. A partial last event needs a reconnect.
export async function* readJobEvents(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let data = []
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return
      buffer += value
      let end
      while ((end = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, end).replace(/\r$/, '')
        buffer = buffer.slice(end + 1)
        if (line === '') {
          const payload = data.join('\n')
          data = []
          if (payload) yield JSON.parse(payload)
        } else if (line.startsWith('data:')) {
          data.push(line.slice(5).replace(/^ /, ''))
        }
      }
    }
  } finally {
    // Do not hold up the completed run while the network finishes closing.
    reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
