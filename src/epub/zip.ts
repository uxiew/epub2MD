import { Buffer } from 'node:buffer'
import { Unzipped, unzipSync } from 'fflate'

export type ZipFile = {
  asText: () => string
  asNodeBuffer: () => Buffer<ArrayBuffer>
}

export class Zip {
  private zip: Unzipped
  constructor(fileContent: Buffer) {
    this.zip = unzipSync(fileContent)
  }

  getFile(path: string): ZipFile {
    let decoded: string
    try {
      decoded = decodeURIComponent(path)
    } catch {
      // fall back to decodeURI if the path contains malformed percent-sequences
      try {
        decoded = decodeURI(path)
      } catch {
        decoded = path
      }
    }
    const normalisedPath = decoded
      .replace(/\\/g, '/') // normalize Windows backslashes for zip lookup
      .replace(/^\//, '') // drop initial slash
    const file = this.zip[normalisedPath]
    if (!file) throw new Error(`Error in epub. File not found: ${normalisedPath}`)
    return {
      asText: () => toString(file),
      asNodeBuffer: () => Buffer.from(file),
    }
  }
}

function toString(buffer: Uint8Array) {
  const decoder = new TextDecoder('utf-8')
  return decoder.decode(buffer)
}
