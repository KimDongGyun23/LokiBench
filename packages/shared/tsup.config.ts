import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  entry: {
    'domain/index': 'src/domain/index.ts',
    'contracts/index': 'src/contracts/index.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  clean: !options.watch,
}));
