import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		environment: 'node',
		include: ['tests/**/*.{spec,test}.ts'],
		setupFiles: ['./tests/setup.ts'],
		typecheck: {
			enabled: true,
			include: ['**/*.{spec,test}.{ts,js}'],
			ignoreSourceErrors: true
		},
		coverage: {
			provider: 'v8',
			include: ['src/**/*.{ts,js}'],
			exclude: [
				'**/*.{spec,test}.{ts,js}',
				'**/*.d.ts',
				'**/types.{ts,js}',
				'**/index.{ts,js}'
			],
			reportsDirectory: 'coverage'
		}
	}
})
