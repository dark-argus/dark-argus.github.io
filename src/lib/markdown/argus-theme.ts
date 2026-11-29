/**
 * "argus" — Shiki theme built from the v2 "Operator Dossier" palette.
 * Code is dark in BOTH site themes (--code-bg is #07080A in ops and
 * #0D0F12 in dossier), so one theme is enough.
 *
 *   keywords ......... ember     strings ........ phosphor
 *   functions ........ intel     types/classes .. spectre
 *   numbers/consts ... warn      comments ....... muted, italic
 *
 * Every foreground is ≥ 4.5:1 on both code backgrounds (and on the
 * highlighted-line tint) — checked by script, not by eye. Lowest pair:
 * comment #8F8C86 on the highlighted-line tint ≈ 5.2:1.
 */
import type { ThemeRegistration } from 'shiki';

export const ARGUS_CODE = {
  bg: '#07080a',
  fg: '#e6e3dc',
  punct: '#a7a49d', // operators, punctuation
  comment: '#8f8c86',
  ember: '#ff7a47', // keywords, tags — ember lifted a touch for small text
  phosphor: '#9df26b', // strings
  intel: '#6fd3ff', // functions
  spectre: '#b79cff', // types, classes, attributes
  warn: '#ffc53d', // numbers, constants, escapes
  crit: '#ff6b81', // deletions
} as const;

const c = ARGUS_CODE;

export const argusTheme: ThemeRegistration = {
  name: 'argus',
  type: 'dark',
  colors: {
    'editor.background': c.bg,
    'editor.foreground': c.fg,
  },
  tokenColors: [
    { settings: { foreground: c.fg } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.comment, fontStyle: 'italic' } },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'keyword.operator.new',
        'keyword.operator.expression',
        'keyword.control',
      ],
      settings: { foreground: c.ember },
    },
    { scope: ['keyword.operator', 'punctuation', 'meta.brace'], settings: { foreground: c.punct } },
    { scope: ['string', 'string.quoted', 'string.template', 'markup.inline.raw'], settings: { foreground: c.phosphor } },
    { scope: ['constant.character.escape', 'string.regexp'], settings: { foreground: c.warn } },
    {
      scope: ['constant.numeric', 'constant.language', 'constant.other', 'support.constant', 'variable.language'],
      settings: { foreground: c.warn },
    },
    {
      scope: [
        'entity.name.function',
        'support.function',
        'meta.function-call entity.name.function',
        'variable.function',
        'entity.name.command',
      ],
      settings: { foreground: c.intel },
    },
    {
      scope: [
        'entity.name.type',
        'entity.name.class',
        'support.type',
        'support.class',
        'entity.other.inherited-class',
        'storage.type.primitive',
      ],
      settings: { foreground: c.spectre },
    },
    { scope: ['variable.parameter'], settings: { foreground: c.fg, fontStyle: 'italic' } },
    { scope: ['variable.other.normal', 'punctuation.definition.variable'], settings: { foreground: c.spectre } },
    { scope: ['entity.name.tag', 'meta.tag'], settings: { foreground: c.ember } },
    { scope: ['entity.other.attribute-name'], settings: { foreground: c.spectre } },
    { scope: ['support.type.property-name', 'meta.object-literal.key'], settings: { foreground: c.intel } },
    // diff
    { scope: ['markup.inserted', 'punctuation.definition.inserted'], settings: { foreground: c.phosphor } },
    { scope: ['markup.deleted', 'punctuation.definition.deleted'], settings: { foreground: c.crit } },
    { scope: ['meta.diff.header', 'meta.diff.range'], settings: { foreground: c.intel } },
    // http
    { scope: ['keyword.control.http', 'keyword.other.http'], settings: { foreground: c.ember } },
    { scope: ['entity.name.header.http', 'support.variable.http'], settings: { foreground: c.comment } },
    // markdown-ish
    { scope: ['markup.heading'], settings: { foreground: c.ember, fontStyle: 'bold' } },
    { scope: ['markup.bold'], settings: { fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
  ],
};
