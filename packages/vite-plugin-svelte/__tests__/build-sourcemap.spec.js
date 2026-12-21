import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { svelte } from '../src/index.js';

const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {Record<string, string>} */
const files = {
	[path.join(root, 'main.js')]: `import { mount } from 'svelte';
import App from './App.svelte';
mount(App, { target: document.body });
`,
	[path.join(root, 'App.svelte')]: `<script>
	let count = $state(0);
</script>

<button onclick={() => count++}>{count}</button>
`
};

/**
 * @param {import('svelte/compiler').PreprocessorGroup[]} preprocess
 * @returns {Promise<import('vite').Rolldown.SourceMap>}
 */
async function buildSourcemap(preprocess) {
	const output = /** @type {import('vite').Rolldown.RolldownOutput} */ (
		await build({
			configFile: false,
			root,
			logLevel: 'silent',
			plugins: [
				{
					name: 'test:files',
					enforce: 'pre',
					resolveId(id, importer) {
						const file = path.resolve(importer ? path.dirname(importer) : root, id);
						if (file in files) return file;
					},
					load(id) {
						return files[id];
					}
				},
				svelte({ configFile: false, preprocess })
			],
			build: {
				write: false,
				sourcemap: true,
				minify: false,
				rollupOptions: { input: 'main.js' }
			}
		})
	);
	const chunk = output.output.find((file) => file.type === 'chunk');
	return /** @type {import('vite').Rolldown.SourceMap} */ (chunk?.map);
}

describe('build sourcemap', () => {
	it('is unchanged by a preprocessor that leaves the component unchanged', async () => {
		const expected = await buildSourcemap([]);
		expect(expected.sources).toContain('../../App.svelte');

		const map = await buildSourcemap([{ name: 'inspect-only', markup: () => {} }]);
		expect(map.sources).toEqual(expected.sources);
		expect(map.mappings).toBe(expected.mappings);
	});
});
