// Builds a searchable page from all the Markdown notes. No dependencies.
// Usage: node site/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');
const { sources, textSections, skip, warnings } = JSON.parse(read('config.json'));

const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '');

// A file becomes one entry per heading that has something to tell
function parse(markdown, source) {
    const entries = [];
    const samples = [];
    const notices = [];
    let section = null;
    let entry = null;
    let fence = null;
    let label = '';

    const open = (title) => {
        entry = { title, section, parts: [] };
        entries.push(entry);
        label = '';
    };
    const add = (type, text) => {
        const last = entry.parts.at(-1);
        if (last?.type === type && ['text', 'quote', 'table'].includes(type)) last.text += `\n${text}`;
        else entry.parts.push({ type, text });
    };

    for (const line of markdown.split('\n')) {
        if (fence) {
            if (!line.startsWith('```')) {
                fence.lines.push(line);
                continue;
            }
            const text = fence.lines.join('\n');
            if (section === 'Sample Files') samples.push({ name: label, text });
            else if (entry) {
                // Only blocks marked as text come from real runs
                // A block introduced as an example of output is shown, not offered for copying
                const type = fence.language === 'text' ? 'output' : /output/i.test(label) ? 'example' : 'code';
                entry.parts.push({ type, text, label, language: fence.language });
            }
            fence = null;
            label = '';
        } else if (line.startsWith('```')) {
            fence = { language: line.slice(3).trim(), lines: [] };
        } else if (line.startsWith('## ')) {
            section = line.slice(3).trim();
            if (skip.includes(section) || section === 'Sample Files') entry = null;
            else open(section);
        } else if (line.startsWith('### ') && section && !skip.includes(section)) {
            open(line.slice(4).trim());
        } else if (/^\*\*.+\*\*:?$/.test(line.trim())) {
            label = plain(line.trim()).replace(/:$/, '');
        } else if (!section && line.startsWith('>')) {
            const text = plain(line.replace(/^>\s?/, '')).trim();
            if (text) notices.push(text);
        } else if (entry && line.trim() && line.trim() !== '---') {
            if (line.startsWith('>')) add('quote', plain(line.replace(/^>\s?/, '')));
            else if (line.startsWith('|')) {
                if (!/^\|[\s:|-]+\|$/.test(line)) add('table', plain(line));
            } else add('text', plain(line));
        }
    }

    const finished = entries
        .filter((item) => item.parts.length)
        .map((item) => {
            const group = textSections.includes(item.section) ? 'text' : source.group;
            const shell = item.parts.filter((part) => part.type === 'code').map((part) => part.text).join('\n');
            const found = warnings.filter(({ pattern, only }) => (!only || only === source.group) && new RegExp(pattern, 'm').test(shell));
            return {
                title: plain(item.title), group, source: source.file,
                section: item.title === item.section ? '' : plain(item.section),
                parts: item.parts, warnings: found.map((warning) => warning.label),
            };
        });
    if (!finished.length) throw new Error(`${source.file}: nothing was found`);
    return { entries: finished, samples, notices: notices.length ? [{ group: source.group, lines: notices }] : [] };
}

const parsed = sources.map((source) => parse(read(`../${source.file}`), source));
const data = {
    groups: [...new Set(['text', ...sources.map((source) => source.group)])],
    entries: parsed.flatMap((item) => item.entries),
    samples: parsed.flatMap((item) => item.samples),
    notices: parsed.flatMap((item) => item.notices),
    synonyms: JSON.parse(read('synonyms.json')),
};
// A "<" inside the data must not end the script element
const json = JSON.stringify(data).replaceAll('<', '\\u003c');
writeFileSync(join(here, 'index.html'), read('template.html').replace('__DATA__', () => json));
const count = (group) => data.entries.filter((entry) => entry.group === group).length;
console.log(`${data.entries.length} entries: ${data.groups.map((group) => `${group} ${count(group)}`).join(', ')}`);
