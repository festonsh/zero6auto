<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'

/**
 * The panel's text editor (bold, italic, underline, a sub-heading, two kinds of list, undo). What it writes is HTML;
 * the server keeps only the tags of shared/utils/richText.ts, so the toolbar offers exactly those and nothing more
 * (no links, images or colours). Used on admin pages only, so the editor's code never reaches visitors.
 */
const props = defineProps<{ id: string; labelledBy: string; describedBy?: string; invalid?: boolean }>()
const model = defineModel<string>({ required: true })

const editor = useEditor({
  content: model.value,
  extensions: [
    StarterKit.configure({
      heading: { levels: [3] }, link: false, code: false, codeBlock: false, blockquote: false, strike: false, horizontalRule: false,
    }),
  ],
  editorProps: {
    attributes: {
      id: props.id, class: 'rt-area', role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': props.labelledBy,
      ...(props.describedBy ? { 'aria-describedby': props.describedBy } : {}),
    },
  },
  // Only a change made in the editor is reported: loading a car must not mark the form as changed.
  onUpdate: ({ editor: e }) => { model.value = e.isEmpty ? '' : e.getHTML() },
})

// The form was filled from outside (a loaded car, a copied listing): show it.
watch(model, (value) => {
  const e = editor.value
  if (!e || value === (e.isEmpty ? '' : e.getHTML())) return
  e.commands.setContent(value, { emitUpdate: false })
})
watch(() => props.invalid, (bad) => editor.value?.view.dom.setAttribute('aria-invalid', String(!!bad)), { immediate: true })
onBeforeUnmount(() => editor.value?.destroy())

// The buttons do not take the focus on a mouse press (mousedown.prevent): the cursor stays in the text, so what is typed
// right after a press lands there with the chosen format. With the keyboard they are ordinary buttons.
type Tool = { key: string; label: string; active: () => boolean; run: () => void; path: string }
const chain = () => editor.value!.chain().focus()
const tools: Tool[][] = [
  [
    { key: 'bold', label: 'Të trasha', active: () => !!editor.value?.isActive('bold'), run: () => chain().toggleBold().run(), path: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zm0 7h7a3.5 3.5 0 0 1 0 7H7z' },
    { key: 'italic', label: 'Të pjerrëta', active: () => !!editor.value?.isActive('italic'), run: () => chain().toggleItalic().run(), path: 'M10 5h8M6 19h8M14 5l-4 14' },
    { key: 'underline', label: 'Të nënvizuara', active: () => !!editor.value?.isActive('underline'), run: () => chain().toggleUnderline().run(), path: 'M7 4v7a5 5 0 0 0 10 0V4M5 20h14' },
  ],
  [
    { key: 'heading', label: 'Nëntitull', active: () => !!editor.value?.isActive('heading', { level: 3 }), run: () => chain().toggleHeading({ level: 3 }).run(), path: 'M5 5v14M13 5v14M5 12h8M17 10l3-1v10' },
    { key: 'bullets', label: 'Listë me pika', active: () => !!editor.value?.isActive('bulletList'), run: () => chain().toggleBulletList().run(), path: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01' },
    { key: 'numbers', label: 'Listë me numra', active: () => !!editor.value?.isActive('orderedList'), run: () => chain().toggleOrderedList().run(), path: 'M10 6h10M10 12h10M10 18h10M4 4.5l1.5-.5v5M4 15h2.5L4 19h2.5' },
  ],
]
const history = [
  { key: 'undo', label: 'Zhbëj', can: () => !!editor.value?.can().undo(), run: () => chain().undo().run(), path: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12h-1' },
  { key: 'redo', label: 'Ribëj', can: () => !!editor.value?.can().redo(), run: () => chain().redo().run(), path: 'm15 7 5 5-5 5M20 12H10a6 6 0 0 0 0 12h1' },
]
</script>

<template>
  <div class="rt" :class="{ 'rt--bad': invalid }">
    <div class="rt-bar" role="toolbar" aria-label="Formatimi i tekstit">
      <template v-for="(group, g) in tools" :key="g">
        <span v-if="g" class="rt-sep" aria-hidden="true" />
        <button
          v-for="t in group" :key="t.key" type="button" class="rt-btn" :class="{ on: t.active() }"
          :aria-label="t.label" :title="t.label" :aria-pressed="t.active()" :disabled="!editor" @mousedown.prevent @click="t.run()"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="t.path" /></svg>
        </button>
      </template>
      <span class="rt-grow" />
      <button v-for="t in history" :key="t.key" type="button" class="rt-btn" :aria-label="t.label" :title="t.label" :disabled="!t.can()" @mousedown.prevent @click="t.run()">
        <svg viewBox="0 0 24 28" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="t.path" /></svg>
      </button>
    </div>
    <EditorContent :editor="editor" class="rt-body" />
  </div>
</template>

<style scoped>
.rt { border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); transition: border-color .15s, box-shadow .15s; }
.rt:hover { border-color: var(--muted-dark); }
.rt:focus-within { border-color: var(--ink); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-strong) 28%, transparent); }
.rt--bad { border-color: #B3261E; }
.rt-bar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 2px; padding: 6px; border-bottom: 1px solid var(--line);
  background: var(--surface-2); border-radius: var(--r-sm) var(--r-sm) 0 0;
}
.rt-btn {
  width: 36px; height: 36px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--ink);
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color .12s;
}
.rt-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--ink) 9%, transparent); }
.rt-btn.on { background: var(--ink); color: #fff; }
.rt-btn:disabled { color: var(--muted-dark); cursor: default; }
.rt-btn:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 1px; }
.rt-sep { width: 1px; height: 20px; margin: 0 6px; background: var(--line); }
.rt-grow { flex: 1; }
.rt-body :deep(.rt-area) {
  min-height: 180px; max-height: 460px; overflow-y: auto; padding: 14px 16px; outline: none;
  font-size: 15px; line-height: 1.6; overflow-wrap: anywhere;
}
.rt-body :deep(p) { margin: 0 0 10px; }
.rt-body :deep(h3) { margin: 16px 0 8px; font-size: 17px; font-weight: 600; line-height: 1.3; }
.rt-body :deep(ul), .rt-body :deep(ol) { margin: 0 0 10px; padding-left: 22px; }
.rt-body :deep(li > p) { margin: 0 0 2px; }
.rt-body :deep(.rt-area > :first-child) { margin-top: 0; }
.rt-body :deep(.rt-area > :last-child) { margin-bottom: 0; }
</style>
