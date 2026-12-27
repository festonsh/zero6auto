import { describe, expect, it } from 'vitest'
import { richText, sanitizeRich, toRich } from '../shared/utils/richText'
import { emptyOwnCar, ownToSummary, validateOwnCar } from '../shared/utils/ownCar'

describe('sanitizeRich', () => {
  it('keeps the editor\'s tags and drops every attribute', () => {
    expect(sanitizeRich('<p class="x" onclick="evil()">A <strong style="color:red">b</strong> <em>c</em> <u>d</u></p><h3 id="t">T</h3><ul><li>1</li></ul><ol><li>2</li></ol><br/>'))
      .toBe('<p>A <strong>b</strong> <em>c</em> <u>d</u></p><h3>T</h3><ul><li>1</li></ul><ol><li>2</li></ol><br>')
  })
  it('maps look-alike tags and removes the rest, keeping their text', () => {
    expect(sanitizeRich('<b>a</b><i>b</i><h1>c</h1><div>d</div><a href="javascript:alert(1)">link</a><span>e</span><img src=x onerror=alert(1)>'))
      .toBe('<strong>a</strong><em>b</em><h3>c</h3><p>d</p>linke')
  })
  it('removes scripts, styles and comments with their content', () => {
    expect(sanitizeRich('a<script>alert(1)</script>b<style>p{}</style>c<!-- x --><iframe src="x">y</iframe>d<svg><script>1</script></svg>e')).toBe('abcde')
  })
  it('leaves nothing a browser could run', () => {
    for (const evil of [
      '<img src=x onerror=alert(1)>', '<p onmouseover="x()">a</p>', '<scr<script>ipt>alert(1)</scr</script>ipt>', '<script>alert(1)', '<a href="javascript:x">a</a>',
      '<svg onload=alert(1)>', '<p style="background:url(javascript:x)">a</p>', '<<p>script>alert(1)</script>', '<iframe srcdoc="<script>1</script>">', '<math><mtext></mtext></math>',
      '<p <script>alert(1)</script>>a</p>', '"><img src=x onerror=1>', '<br onfocus=1 autofocus>',
    ]) {
      const out = sanitizeRich(evil)
      expect(out, evil).not.toMatch(/<(?!\/?(?:p|br|strong|em|u|h3|ul|ol|li)>)/)
      expect(sanitizeRich(out), evil).toBe(out)
    }
  })
  it('escapes loose signs and keeps entities', () => {
    expect(sanitizeRich('5 < 6 & 7 > 2 &amp; &nbsp; &#39; &uuml; &bogus')).toBe('5 &lt; 6 &amp; 7 &gt; 2 &amp; &nbsp; &#39; &uuml; &amp;bogus')
  })
})

describe('toRich', () => {
  it('turns plain text into paragraphs and keeps its line breaks', () => {
    expect(toRich(' a\r\nb\n\n\nc & d <3 ')).toBe('<p>a<br>b</p><p>c &amp; d &lt;3</p>')
  })
  it('cleans editor HTML and is stable when run twice', () => {
    const once = toRich('<p>A <strong>b</strong></p>\n<ul><li><p>x</p></li></ul><p></p>')
    expect(once).toBe('<p>A <strong>b</strong></p> <ul><li><p>x</p></li></ul>')
    expect(toRich(once)).toBe(once)
    expect(toRich(toRich('a\nb'))).toBe('<p>a<br>b</p>')
  })
  it('a description with nothing to read is empty', () => {
    for (const blank of ['', '   ', '<p></p>', '<p>&nbsp;</p>', '<p> </p><p><br></p>', '<p>\u00a0\u200b</p>', '<ul><li></li></ul>', '<p><script>x</script></p>', null, undefined, 7, ['a']]) {
      expect(toRich(blank), JSON.stringify(blank)).toBe('')
    }
    expect(toRich('<script>x</script>')).toBe('<p>&lt;script&gt;x&lt;/script&gt;</p>') // no formatting tag: shown as the text it is
    expect(toRich('<p>0</p>')).toBe('<p>0</p>')
    expect(toRich('<p>ü</p>')).toBe('<p>ü</p>')
  })
})

describe('richText', () => {
  it('gives what a reader sees', () => {
    expect(richText('<h3>T</h3><p>a &amp; b<br>c</p><ul><li>x</li><li>y</li></ul>')).toBe('T\na & b\nc\nx\ny')
  })
})

describe('description of an own car', () => {
  const car = { ...emptyOwnCar(), make: 'VW', model: 'Golf', regYear: 2019, modelYear: 2019, km: 1, fuel: 'diesel', transmission: 'auto' }
  it('is cleaned when saved and counted by its text, not its tags', () => {
    const r = validateOwnCar({ ...car, description: '<p onclick="x()">Mirë <b>shumë</b><script>alert(1)</script></p>' })
    expect(r.ok && r.value.description).toBe('<p>Mirë <strong>shumë</strong></p>')
    expect(validateOwnCar({ ...car, description: `<p>${'<strong>x</strong>'.repeat(3000)}</p>` }).ok).toBe(false) // over 20,000 characters of HTML
    expect(validateOwnCar({ ...car, description: `<p>${'x'.repeat(3000)}</p>` }).ok).toBe(true)
    const long = validateOwnCar({ ...car, description: `<p>${'x'.repeat(3001)}</p>` })
    expect(!long.ok && long.errors.description).toBeTruthy()
  })
  it('is cleaned again when shown (a row saved before the editor, or changed by hand)', () => {
    expect(ownToSummary(1, { ...car, description: 'a\nb' } as never, []).own?.description).toBe('<p>a<br>b</p>')
    expect(ownToSummary(1, { ...car, description: '<p>a</p><img src=x onerror=alert(1)>' } as never, []).own?.description).toBe('<p>a</p>')
  })
})
