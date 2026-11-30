import { Buffer } from 'node:buffer'
import path from 'node:path/posix'
import _ from 'lodash'

import parseSection, { Section } from '../parseSection'
import { parseOptions, ParserOptions } from './options'
import { Zip } from './zip'
import type { ZipFile } from './zip'
import { parseStructure } from '../xml'
import type { Structure } from '../xml'

export const defaultOptions = { type: 'path', expand: false } as ParserOptions

export class Epub {
  private zip: Zip
  structure: Structure
  sections: Section[]

  constructor(fileContent: Buffer, private options: ParserOptions) {
    this.zip = new Zip(fileContent)
    this.structure = parseStructure(this.zip)
    this.sections = this._resolveSections()
  }

  getFile(filePath: string): ZipFile {
    const isAbsolute = filePath.startsWith('/')
    const absolutePath = isAbsolute
      ? filePath.slice(1)
      : path.join(this.structure.contentRoot, filePath)
    const file = this.zip.getFile(absolutePath)
    return file
  }

  /**
   * Resolves and parses sections of an EPUB document.
   *
   * @param {string} [id] - Optional specific section ID to resolve. If not provided, resolves all sections.
   * @returns {Section[]} An array of parsed document sections.
   * ```example
   * Section {
   *  id: "chapter_104",
   *  htmlString: "...",
   *  htmlObjects: [
   *    {
   *      tag: "p",
   *      content: "...",
   *      attributes: {
   *        class: "paragraph"
   *      }
   *    }
   *  ]
   *  ...
   * }[]
   * ```
   * @private
   */
  private _resolveSections(id?: string) {
    let list: any[] = _.union(Object.keys(this.structure.opf.spine!))
    // no chain
    if (id) {
      list = [id]
    }
    return list.map((id) => {
      const path = this.structure.opf.manifest.getById(id)!.href
      const html = this.getFile(path).asText()
      const section = parseSection({
        id,
        htmlString: html,
        getFile: this.getFile.bind(this),
        getItemId: (href) => this.structure.opf.manifest.getItemId(href),
        expand: this.options.expand,
      })

      if (this.options.convertToMarkdown) {
        section.register(this.options.convertToMarkdown)
      }
      return section
    })
  }

  getSection(id: string): Section | null {
    let sectionIndex = -1
    if (this.structure.opf.spine) sectionIndex = this.structure.opf.spine[id]
    // fix other html ont include spine structure
    if (sectionIndex === undefined) {
      return this._resolveSections(id)[0]
    }
    return this.sections ? (sectionIndex != -1 ? this.sections[sectionIndex] : null) : null
  }
}

export default function parse(pathOrFileContent: string | Buffer, options?: ParserOptions): Epub {
  const { fileContent, parsedOptions } = parseOptions(pathOrFileContent, options)
  return new Epub(fileContent as Buffer, parsedOptions)
}
