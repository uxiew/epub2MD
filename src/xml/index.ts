import path from 'node:path/posix'
import logger from '../logger'
import { parseMetaContainer } from './meta-container'
import { parseOpf } from './opf'
import { parseToc } from './toc'
import { Zip } from '../epub/zip'
import type { Opf } from './opf'
import type { Toc } from './toc'

export { Toc } from './toc'
export type { Opf } from './opf'
export type { TocItem } from './toc'

export type Structure = {
  contentRoot: string
  opf: Opf
  toc: Toc | undefined
}

export function parseStructure(zip: Zip): Structure {
  const parse = new Parse(zip)
  const { opfPath, contentRoot } = parse.metaContainer()
  const opf = parse.opf(opfPath)
  const toc = parse.toc(opf, contentRoot)

  return {
    contentRoot,
    opf,
    toc,
  }
}

class Parse {
  constructor(private zip: Zip) {}
  metaContainer() {
    const string = this.zip.getFile('/META-INF/container.xml').asText()
    return parseMetaContainer(string)
  }
  opf(path: string) {
    const string = this.zip.getFile(path).asText()
    return parseOpf(string)
  }
  // https://github.com/gaoxiaoliangz/epub-parser/issues/13
  // https://www.w3.org/publishing/epub32/epub-packages.html#sec-spine-elem
  toc(opf: Opf, contentRoot: string) {
    const relativePath = opf.manifest.getById('ncx')?.href
    if (!relativePath) return
    try {
      const fullPath = path.join(contentRoot, relativePath)
      const string = this.zip.getFile(fullPath).asText()
      return parseToc(string, (href) => opf.manifest.getItemId(href))
    } catch (error) {
      logger.warn('Failed to read or parse TOC file, skipping TOC', error)
      return undefined
    }
  }
}
