/** Hands a downloaded file to the browser under the name it was stored with. */
export const downloadBlob = (blob: Blob, fileName: string): void => {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  // Revoked after the click has been handled: a browser that still has not started the download drops it when
  // the URL goes away in the same tick.
  window.setTimeout(() => window.URL.revokeObjectURL(url), 0)
}
