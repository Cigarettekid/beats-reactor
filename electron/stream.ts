// A line may span any number of OS pipe reads. Never accumulate an oversized record.
export function lines(accept: (v: unknown) => void) {
  let pending = '',
    discard = false
  return (chunk: string) => {
    for (const part of chunk.split(/(?<=\n)/)) {
      const done = part.endsWith('\n')
      if (!discard && pending.length + part.length <= 65536) pending += part
      else discard = true
      if (done) {
        if (!discard) {
          try {
            accept(JSON.parse(pending))
          } catch {
            /* invalid JSON */
          }
        }
        pending = ''
        discard = false
      }
    }
  }
}
