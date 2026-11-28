import { defineConfig } from 'tsdown'

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm', 'cjs'],

	platform: 'neutral',
	fixedExtension: false,

	tsconfig: 'tsconfig.build.json',
	dts: true,

	minify: true,
	clean: true,

	outputOptions: {
		exports: 'named'
	}
})
