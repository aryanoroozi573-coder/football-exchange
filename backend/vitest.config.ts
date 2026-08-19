import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'C:/Users/arya/Desktop/New folder/backend',
  resolve: {
    extensions: ['.ts', '.js']
  },
  test: {
    include: ['src/**/*.test.ts']
  }
});
